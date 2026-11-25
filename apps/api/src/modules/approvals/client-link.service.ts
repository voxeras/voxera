import jwt from 'jsonwebtoken';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../../config/index';
import { ApprovalRequestModel } from '../../database/models/approval-request.model';
import { ApprovalStepModel } from '../../database/models/approval-step.model';
import { ApprovalActionModel } from '../../database/models/approval-action.model';
import { ContentItemModel } from '../../database/models/content-item.model';
import { OrganizationModel } from '../../database/models/organization.model';
import { WorkspaceModel } from '../../database/models/workspace.model';
import { PublicationModel } from '../../database/models/publication.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { ConflictError } from '../../common/errors/conflict-error';
import { enqueueAutomations } from '../automations/automation-runner';

const PURPOSE = 'client_approval';
const WORKSPACE_PURPOSE = 'client_workspace';

interface ClientTokenPayload {
  purpose: typeof PURPOSE;
  approvalRequestId: string;
  organizationId: string;
  jti: string;
}

export class ClientLinkService {
  async createLink(organizationId: string, requestId: string) {
    const request = await ApprovalRequestModel.findOne({
      _id: requestId,
      organizationId,
      deletedAt: null,
    });
    if (!request) throw new NotFoundError('Approval request not found');
    const jti = uuidv4();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    request.clientLinkJti = jti;
    request.clientLinkExpiresAt = expiresAt;
    await request.save();
    const token = jwt.sign(
      { purpose: PURPOSE, approvalRequestId: requestId, organizationId, jti } satisfies ClientTokenPayload,
      config.jwtSecret,
      { expiresIn: '7d' }
    );
    return { token, expiresAt: expiresAt.toISOString() };
  }

  async view(token: string) {
    const request = await this.load(token);
    const content = await ContentItemModel.findById(request.contentItemId).lean();
    const organization = await OrganizationModel.findById(request.organizationId).lean();
    const snapshot = (content?.metadata || {}) as { text?: string };
    return {
      status: request.status,
      contentVersion: request.contentVersion,
      title: content?.title || 'Post',
      text: snapshot.text || content?.notes || '',
      organizationName: (organization as { name?: string } | null)?.name || 'Voxera',
      expiresAt: request.clientLinkExpiresAt,
    };
  }

  async decide(token: string, action: 'approved' | 'changes_requested', comment?: string) {
    const request = await this.load(token);
    return this.applyDecision(request, action, comment);
  }

  private async applyDecision(
    request: { status: string; _id: { toString(): string }; organizationId: string; workspaceId: string; save(): Promise<unknown>; completedAt: Date | null },
    action: 'approved' | 'changes_requested',
    comment?: string
  ) {
    if (request.status !== 'pending') {
      throw new ConflictError('This approval is already finished');
    }
    const step = await ApprovalStepModel.findOne({ approvalRequestId: request._id.toString() }).sort({ sequence: 1 });
    if (step) {
      await ApprovalActionModel.create({
        approvalRequestId: request._id.toString(),
        approvalStepId: step._id.toString(),
        organizationId: request.organizationId,
        workspaceId: request.workspaceId,
        actorId: 'client-link',
        action,
        comment: comment || null,
      });
      step.status = action === 'approved' ? 'approved' : 'changes_requested';
      step.completedAt = new Date();
      await step.save();
    }
    request.status = action;
    request.completedAt = new Date();
    await request.save();
    if (action === 'approved') {
      void enqueueAutomations({
        trigger: 'approval.approved',
        organizationId: request.organizationId,
        workspaceId: request.workspaceId,
        text: comment || '',
      }).catch(() => undefined);
    }
    return { status: request.status };
  }

  async createWorkspaceLink(organizationId: string, workspaceId: string) {
    const workspace = await WorkspaceModel.findOne({ _id: workspaceId, organizationId, deletedAt: null });
    if (!workspace) throw new NotFoundError('Workspace not found');
    const jti = uuidv4();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    workspace.set('settings.clientViewJti', jti);
    workspace.set('settings.clientViewExpiresAt', expiresAt);
    await workspace.save();
    const token = jwt.sign(
      { purpose: WORKSPACE_PURPOSE, organizationId, workspaceId, jti },
      config.jwtSecret,
      { expiresIn: '7d' }
    );
    return { token, expiresAt: expiresAt.toISOString() };
  }

  async viewWorkspace(token: string) {
    const workspace = await this.loadWorkspace(token);
    const organization = await OrganizationModel.findById(workspace.organizationId).lean();
    const scheduled = await PublicationModel.find({
      organizationId: workspace.organizationId,
      workspaceId: workspace._id.toString(),
      status: 'scheduled',
      deletedAt: null,
    })
      .sort({ scheduledAtUtc: 1 })
      .limit(20)
      .lean();
    const approvals = await ApprovalRequestModel.find({
      organizationId: workspace.organizationId,
      workspaceId: workspace._id.toString(),
      status: 'pending',
      deletedAt: null,
    })
      .sort({ requestedAt: -1 })
      .limit(20)
      .lean();
    const contentIds = approvals.map((item) => item.contentItemId);
    const contents = await ContentItemModel.find({ _id: { $in: contentIds } }).lean();
    const titles = new Map(contents.map((item) => [item._id.toString(), item.title]));
    const organizationRecord = organization as { name?: string; logo?: string | null } | null;
    return {
      organizationName: organizationRecord?.name || 'Voxera',
      organizationLogo: organizationRecord?.logo || null,
      workspaceColor: workspace.color || null,
      workspaceName: workspace.name,
      scheduled: scheduled.map((item) => ({
        id: item._id.toString(),
        provider: item.provider,
        text: (item.content?.text || '').slice(0, 180),
        scheduledAt: item.scheduledAtUtc,
      })),
      approvals: approvals.map((item) => ({
        id: item._id.toString(),
        title: titles.get(item.contentItemId) || 'Post',
        status: item.status,
        contentVersion: item.contentVersion,
      })),
    };
  }

  async decideWorkspace(token: string, requestId: string, action: 'approved' | 'changes_requested', comment?: string) {
    const workspace = await this.loadWorkspace(token);
    const request = await ApprovalRequestModel.findOne({
      _id: requestId,
      organizationId: workspace.organizationId,
      workspaceId: workspace._id.toString(),
      deletedAt: null,
    });
    if (!request) throw new NotFoundError('Approval request not found');
    return this.applyDecision(request, action, comment);
  }

  async workspaceReportPdf(token: string) {
    const view = await this.viewWorkspace(token);
    const lines = [
      view.organizationName,
      `${view.workspaceName} client report`,
      'Scheduled',
      ...view.scheduled.map((item) => `${item.provider}: ${item.text || 'Post'}`),
      'Pending approvals',
      ...view.approvals.map((item) => `${item.title} v${item.contentVersion}`),
    ];
    return brandedPdf(lines.length > 2 ? lines : [...lines, 'Nothing is waiting.']);
  }

  async reportPdf(token: string) {
    const view = await this.view(token);
    return brandedPdf([
      view.organizationName,
      'Approval report',
      view.title,
      `Status: ${view.status}`,
      `Version ${view.contentVersion}`,
      view.text || 'No caption stored for this post.',
    ]);
  }

  private async load(token: string) {
    let payload: ClientTokenPayload;
    try {
      payload = jwt.verify(token, config.jwtSecret) as ClientTokenPayload;
    } catch {
      throw new UnauthorizedError('This client link has expired');
    }
    if (payload.purpose !== PURPOSE || !payload.approvalRequestId || !payload.jti) {
      throw new UnauthorizedError('This link cannot open the rest of Voxera');
    }
    const request = await ApprovalRequestModel.findOne({
      _id: payload.approvalRequestId,
      organizationId: payload.organizationId,
      clientLinkJti: payload.jti,
      deletedAt: null,
    });
    if (!request || (request.clientLinkExpiresAt && request.clientLinkExpiresAt.getTime() < Date.now())) {
      throw new UnauthorizedError('This client link has expired');
    }
    return request;
  }

  private async loadWorkspace(token: string) {
    let payload: { purpose?: string; organizationId?: string; workspaceId?: string; jti?: string };
    try {
      payload = jwt.verify(token, config.jwtSecret) as typeof payload;
    } catch {
      throw new UnauthorizedError('This client link has expired');
    }
    if (payload.purpose !== WORKSPACE_PURPOSE || !payload.workspaceId || !payload.jti) {
      throw new UnauthorizedError('This link cannot open the rest of Voxera');
    }
    const workspace = await WorkspaceModel.findOne({
      _id: payload.workspaceId,
      organizationId: payload.organizationId,
      'settings.clientViewJti': payload.jti,
      deletedAt: null,
    });
    const expiresAt = workspace?.settings?.clientViewExpiresAt;
    if (!workspace || (expiresAt && new Date(expiresAt).getTime() < Date.now())) {
      throw new UnauthorizedError('This client link has expired');
    }
    return workspace;
  }
}

function brandedPdf(lines: string[]) {
  const escaped = lines
    .map((line) => line.replace(/[^\x20-\x7E]/g, ' ').replace(/[()\\]/g, (char) => `\\${char}`).slice(0, 180))
    .map((line, index) => `${index === 0 ? '' : 'T* '}(${line}) Tj`)
    .join('\n');
  const stream = `BT /F1 14 Tf 50 760 Td 16 TL\n${escaped}\nET`;
  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Count 1 /Kids [3 0 R] >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(stream)} >> stream\n${stream}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];
  let body = '%PDF-1.4\n';
  const offsets = [0];
  for (const object of objects) {
    offsets.push(Buffer.byteLength(body));
    body += `${object}\n`;
  }
  const xref = Buffer.byteLength(body);
  body += `xref\n0 ${objects.length + 1}\n`;
  body += '0000000000 65535 f \n';
  for (let index = 1; index < offsets.length; index += 1) {
    body += `${String(offsets[index]).padStart(10, '0')} 00000 n \n`;
  }
  body += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return Buffer.from(body);
}

export const clientLinkService = new ClientLinkService();
