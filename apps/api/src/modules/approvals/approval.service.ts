import {
  ApprovalWorkflowModel,
  IApprovalWorkflowDocument,
} from '@voxera/db/models/approval-workflow.model';
import {
  ApprovalRequestModel,
  IApprovalRequestDocument,
} from '@voxera/db/models/approval-request.model';
import { ApprovalStepModel, IApprovalStepDocument } from '@voxera/db/models/approval-step.model';
import { ApprovalActionModel } from '@voxera/db/models/approval-action.model';
import { ContentItemModel } from '@voxera/db/models/content-item.model';
import { ContentVersionModel } from '@voxera/db/models/content-version.model';
import { PublicationModel } from '@voxera/db/models/publication.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { ConflictError } from '../../common/errors/conflict-error';
import { EVENT_TYPES } from '@voxera/constants';
import type {
  TenantContext,
  ApprovalWorkflowStepConfig,
  ApprovalActorDefinition,
} from '@voxera/types';
import type {
  CreateApprovalWorkflowInput,
  UpdateApprovalWorkflowInput,
  CreateApprovalRequestInput,
  SubmitApprovalActionInput,
} from '@voxera/validation';
import { v4 as uuidv4 } from 'uuid';
import { notifyApprovalRequest } from '../integrations/publish-notifier';
import { notifyWorkspaceMembers } from '../notifications/workspace-notify';
import { enqueueAutomations } from '../automations/automation-runner';

export class ApprovalService {
  /**
   * Creates a reusable or workspace-specific approval workflow.
   */
  async createWorkflow(
    userId: string,
    tenantContext: TenantContext,
    input: CreateApprovalWorkflowInput
  ): Promise<IApprovalWorkflowDocument> {
    const workflow = await ApprovalWorkflowModel.create({
      organizationId: tenantContext.organizationId,
      workspaceId: input.workspaceId || tenantContext.workspaceId || null,
      name: input.name,
      description: input.description || null,
      status: 'active',
      appliesTo: input.appliesTo || {},
      steps: input.steps.map((s, idx) => ({
        sequence: s.sequence || idx + 1,
        name: s.name,
        mode: s.mode || 'sequential',
        assignedActors: s.assignedActors,
        requiredApprovals: s.requiredApprovals || 1,
      })),
      createdBy: userId,
    });

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.APPROVAL.WORKFLOW_CREATED,
      payload: {
        workflowId: workflow._id.toString(),
        name: workflow.name,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: workflow.workspaceId || undefined,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return workflow;
  }

  /**
   * Updates an approval workflow.
   */
  async updateWorkflow(
    userId: string,
    tenantContext: TenantContext,
    workflowId: string,
    input: UpdateApprovalWorkflowInput
  ): Promise<IApprovalWorkflowDocument> {
    const workflow = await ApprovalWorkflowModel.findOne({
      _id: workflowId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!workflow) {
      throw new NotFoundError('Approval workflow not found');
    }

    if (input.name !== undefined) workflow.name = input.name;
    if (input.description !== undefined) workflow.description = input.description;
    if (input.status !== undefined) workflow.status = input.status as any;
    if (input.appliesTo !== undefined) workflow.appliesTo = input.appliesTo as any;
    if (input.steps !== undefined) {
      workflow.steps = input.steps.map((s, idx) => ({
        sequence: s.sequence || idx + 1,
        name: s.name,
        mode: s.mode || 'sequential',
        assignedActors: s.assignedActors as any,
        requiredApprovals: s.requiredApprovals || 1,
      })) as any;
    }

    await workflow.save();

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.APPROVAL.WORKFLOW_UPDATED,
      payload: {
        workflowId: workflow._id.toString(),
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: workflow.workspaceId || undefined,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return workflow;
  }

  /**
   * Retrieves single workflow.
   */
  async getWorkflowById(
    tenantContext: TenantContext,
    workflowId: string
  ): Promise<IApprovalWorkflowDocument> {
    const workflow = await ApprovalWorkflowModel.findOne({
      _id: workflowId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!workflow) {
      throw new NotFoundError('Approval workflow not found');
    }
    return workflow;
  }

  /**
   * Lists available workflows for the tenant/workspace.
   */
  async listWorkflows(tenantContext: TenantContext): Promise<IApprovalWorkflowDocument[]> {
    const filter: Record<string, unknown> = {
      organizationId: tenantContext.organizationId,
      deletedAt: null,
      status: 'active',
      $or: [
        { workspaceId: null }, // Reusable org workflows
        ...(tenantContext.workspaceId ? [{ workspaceId: tenantContext.workspaceId }] : []),
      ],
    };

    return ApprovalWorkflowModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  /**
   * Creates an approval request bound to an exact content version and instantiates approval steps.
   */
  async createApprovalRequest(
    userId: string,
    tenantContext: TenantContext,
    contentId: string,
    input: CreateApprovalRequestInput
  ): Promise<{ request: IApprovalRequestDocument; steps: IApprovalStepDocument[] }> {
    if (!tenantContext.workspaceId) {
      throw new BadRequestError('Workspace context is required');
    }

    const contentItem = await ContentItemModel.findOne({
      _id: contentId,
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      deletedAt: null,
    });

    if (!contentItem) {
      throw new NotFoundError('Content item not found');
    }

    const targetVersion = input.contentVersion || contentItem.currentVersion;

    // Supersede any existing pending approval requests for this content item
    await ApprovalRequestModel.updateMany(
      {
        contentItemId: contentId,
        status: 'pending',
      },
      {
        $set: { status: 'superseded', completedAt: new Date() },
      }
    );

    // Resolve workflow
    let workflow: IApprovalWorkflowDocument | null = null;
    if (input.workflowId) {
      workflow = await this.getWorkflowById(tenantContext, input.workflowId);
    } else {
      // Find workspace or org default workflow
      workflow = await ApprovalWorkflowModel.findOne({
        organizationId: tenantContext.organizationId,
        deletedAt: null,
        status: 'active',
        $or: [{ workspaceId: tenantContext.workspaceId }, { workspaceId: null }],
      }).sort({ workspaceId: -1, createdAt: -1 });
    }

    // Default step configuration if no custom workflow exists: Workspace Manager approval
    const stepConfigs: ApprovalWorkflowStepConfig[] = workflow?.steps?.length
      ? workflow.steps
      : [
          {
            sequence: 1,
            name: 'Manager Review',
            mode: 'sequential',
            assignedActors: [{ type: 'workspace_role', id: 'manager' }],
            requiredApprovals: 1,
          },
        ];

    const workflowId = workflow?._id?.toString() || 'default-manager-workflow';

    // Create ApprovalRequest document
    const request = await ApprovalRequestModel.create({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      contentItemId: contentId,
      contentVersion: targetVersion,
      workflowId,
      status: 'pending',
      requestedBy: userId,
      requestedAt: new Date(),
      currentStepSequence: 1,
    });

    // Create ApprovalStep documents
    const steps: IApprovalStepDocument[] = [];
    for (let i = 0; i < stepConfigs.length; i++) {
      const config = stepConfigs[i];
      const isFirst = i === 0;
      const step = await ApprovalStepModel.create({
        approvalRequestId: request._id.toString(),
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId,
        sequence: config.sequence,
        name: config.name,
        mode: config.mode,
        requiredApprovals: config.requiredApprovals,
        status: isFirst ? 'in_progress' : 'pending',
        assignedActors: config.assignedActors,
        startedAt: isFirst ? new Date() : null,
      });
      steps.push(step);
    }

    // Update ContentItem status
    contentItem.status = 'in_review';
    await contentItem.save();

    // Transactional Outbox Events
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.APPROVAL.REQUEST_CREATED,
      payload: {
        approvalRequestId: request._id.toString(),
        contentItemId: contentId,
        contentVersion: targetVersion,
        workflowId,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: tenantContext.organizationId,
        workspaceId: tenantContext.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    if (steps.length > 0) {
      await OutboxEventModel.create({
        eventType: EVENT_TYPES.APPROVAL.STEP_STARTED,
        payload: {
          approvalRequestId: request._id.toString(),
          stepId: steps[0]._id.toString(),
          sequence: steps[0].sequence,
          name: steps[0].name,
        },
        metadata: {
          eventId: uuidv4(),
          correlationId: tenantContext.requestId,
          causationId: null,
          source: 'voxera-api',
          organizationId: tenantContext.organizationId,
          workspaceId: tenantContext.workspaceId,
          userId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });
    }

    const snapshot = (contentItem.metadata || {}) as { text?: string };
    void notifyApprovalRequest({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      requestId: request._id.toString(),
      title: contentItem.title || 'Post',
      text: snapshot.text || contentItem.notes || '',
    }).catch(() => undefined);
    void notifyWorkspaceMembers({
      organizationId: tenantContext.organizationId,
      workspaceId: tenantContext.workspaceId,
      category: 'approval',
      title: 'Approval needed',
      message: contentItem.title || 'Post',
      deepLink: '/approvals',
      metadata: { approvalRequestId: request._id.toString() },
    }).catch(() => undefined);

    return { request, steps };
  }

  /**
   * Retrieves an approval request with all steps and actions.
   */
  async getApprovalRequestById(
    tenantContext: TenantContext,
    requestId: string
  ): Promise<{
    request: IApprovalRequestDocument;
    steps: IApprovalStepDocument[];
    actions: any[];
  }> {
    const request = await ApprovalRequestModel.findOne({
      _id: requestId,
      organizationId: tenantContext.organizationId,
    });

    if (!request) {
      throw new NotFoundError('Approval request not found');
    }

    const steps = await ApprovalStepModel.find({
      approvalRequestId: requestId,
    }).sort({ sequence: 1 });

    const actions = await ApprovalActionModel.find({
      approvalRequestId: requestId,
    }).sort({ createdAt: 1 });

    return { request, steps, actions };
  }

  /**
   * Submits an immutable approval action (approved, rejected, changes_requested) with actor authorization check.
   */
  async submitApprovalAction(
    userId: string,
    tenantContext: TenantContext,
    requestId: string,
    input: SubmitApprovalActionInput
  ): Promise<{ request: IApprovalRequestDocument; step: IApprovalStepDocument }> {
    const { request, steps } = await this.getApprovalRequestById(tenantContext, requestId);

    if (request.status !== 'pending') {
      throw new ConflictError(`Cannot perform action on approval request in '${request.status}' status`);
    }

    // Version Invariant Check: Verify content version hasn't drifted
    const contentItem = await ContentItemModel.findById(request.contentItemId);
    if (!contentItem || contentItem.deletedAt) {
      throw new NotFoundError('Associated content item not found or deleted');
    }

    if (contentItem.currentVersion !== request.contentVersion) {
      request.status = 'superseded';
      request.completedAt = new Date();
      await request.save();

      throw new ConflictError(
        `Content has been modified to version ${contentItem.currentVersion} since approval request was created for version ${request.contentVersion}. Approval request is now superseded.`
      );
    }

    // Active Step
    const currentStep = steps.find(
      (s) => s.sequence === request.currentStepSequence && s.status === 'in_progress'
    );

    if (!currentStep) {
      throw new ConflictError('No active approval step in progress');
    }

    // Authorization Check: Is user an authorized actor for this step?
    const isAuthorized = this.isUserAuthorizedForStep(
      userId,
      tenantContext,
      currentStep.assignedActors
    );

    if (!isAuthorized) {
      throw new ForbiddenError(
        'You are not authorized to submit approval actions for this step'
      );
    }

    // Prevent duplicate action from the same actor on this step
    const existingAction = await ApprovalActionModel.findOne({
      approvalStepId: currentStep._id.toString(),
      actorId: userId,
    });

    if (existingAction) {
      throw new ConflictError('You have already submitted an action for this approval step');
    }

    // Record immutable audit action
    await ApprovalActionModel.create({
      approvalRequestId: request._id.toString(),
      approvalStepId: currentStep._id.toString(),
      organizationId: tenantContext.organizationId,
      workspaceId: request.workspaceId,
      actorId: userId,
      // The controller maps the short forms; this keeps direct callers within the schema enum.
      action: input.action === 'approve' ? 'approved' : input.action === 'reject' ? 'rejected' : input.action,
      comment: input.comment || null,
    });

    // Handle rejection or changes requested
    if (input.action === 'rejected') {
      currentStep.status = 'rejected';
      currentStep.completedAt = new Date();
      await currentStep.save();

      request.status = 'rejected';
      request.completedAt = new Date();
      await request.save();

      contentItem.status = 'changes_requested';
      await contentItem.save();

      await OutboxEventModel.create({
        eventType: EVENT_TYPES.APPROVAL.STEP_REJECTED,
        payload: { approvalRequestId: request._id.toString(), stepId: currentStep._id.toString() },
        metadata: {
          eventId: uuidv4(),
          correlationId: tenantContext.requestId,
          causationId: null,
          source: 'voxera-api',
          organizationId: tenantContext.organizationId,
          workspaceId: request.workspaceId,
          userId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });

      await OutboxEventModel.create({
        eventType: EVENT_TYPES.APPROVAL.REQUEST_REJECTED,
        payload: { approvalRequestId: request._id.toString(), contentItemId: contentItem._id.toString() },
        metadata: {
          eventId: uuidv4(),
          correlationId: tenantContext.requestId,
          causationId: null,
          source: 'voxera-api',
          organizationId: tenantContext.organizationId,
          workspaceId: request.workspaceId,
          userId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });

      void enqueueAutomations({
        trigger: 'approval.rejected',
        organizationId: tenantContext.organizationId,
        workspaceId: request.workspaceId,
        title: contentItem.title || 'Post',
        text: input.comment || contentItem.notes || '',
      }).catch(() => undefined);

      return { request, step: currentStep };
    }

    if (input.action === 'changes_requested') {
      currentStep.status = 'changes_requested';
      currentStep.completedAt = new Date();
      await currentStep.save();

      request.status = 'changes_requested';
      request.completedAt = new Date();
      await request.save();

      contentItem.status = 'changes_requested';
      await contentItem.save();

      await OutboxEventModel.create({
        eventType: EVENT_TYPES.APPROVAL.CHANGES_REQUESTED,
        payload: { approvalRequestId: request._id.toString(), stepId: currentStep._id.toString() },
        metadata: {
          eventId: uuidv4(),
          correlationId: tenantContext.requestId,
          causationId: null,
          source: 'voxera-api',
          organizationId: tenantContext.organizationId,
          workspaceId: request.workspaceId,
          userId,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });

      return { request, step: currentStep };
    }

    // Handle Approval
    if (input.action === 'approved') {
      const approvedCount = await ApprovalActionModel.countDocuments({
        approvalStepId: currentStep._id.toString(),
        action: 'approved',
      });

      if (approvedCount >= currentStep.requiredApprovals) {
        currentStep.status = 'approved';
        currentStep.completedAt = new Date();
        await currentStep.save();

        await OutboxEventModel.create({
          eventType: EVENT_TYPES.APPROVAL.STEP_APPROVED,
          payload: { approvalRequestId: request._id.toString(), stepId: currentStep._id.toString() },
          metadata: {
            eventId: uuidv4(),
            correlationId: tenantContext.requestId,
            causationId: null,
            source: 'voxera-api',
            organizationId: tenantContext.organizationId,
            workspaceId: request.workspaceId,
            userId,
            timestamp: new Date(),
          },
          deliveryStatus: 'pending',
        });

        // Check if there is a next step
        const nextStep = steps.find((s) => s.sequence === currentStep.sequence + 1);
        if (nextStep) {
          nextStep.status = 'in_progress';
          nextStep.startedAt = new Date();
          await nextStep.save();

          request.currentStepSequence = nextStep.sequence;
          await request.save();

          await OutboxEventModel.create({
            eventType: EVENT_TYPES.APPROVAL.STEP_STARTED,
            payload: { approvalRequestId: request._id.toString(), stepId: nextStep._id.toString() },
            metadata: {
              eventId: uuidv4(),
              correlationId: tenantContext.requestId,
              causationId: null,
              source: 'voxera-api',
              organizationId: tenantContext.organizationId,
              workspaceId: request.workspaceId,
              userId,
              timestamp: new Date(),
            },
            deliveryStatus: 'pending',
          });
        } else {
          // All steps completed and approved!
          request.status = 'approved';
          request.completedAt = new Date();
          await request.save();

          contentItem.status = 'approved';
          await contentItem.save();

          // Mark valid publications as approved / ready
          await PublicationModel.updateMany(
            {
              contentItemId: contentItem._id.toString(),
              status: 'valid',
              deletedAt: null,
            },
            {
              $set: { status: 'approved' },
            }
          );

          await OutboxEventModel.create({
            eventType: EVENT_TYPES.APPROVAL.REQUEST_APPROVED,
            payload: {
              approvalRequestId: request._id.toString(),
              contentItemId: contentItem._id.toString(),
              contentVersion: request.contentVersion,
            },
            metadata: {
              eventId: uuidv4(),
              correlationId: tenantContext.requestId,
              causationId: null,
              source: 'voxera-api',
              organizationId: tenantContext.organizationId,
              workspaceId: request.workspaceId,
              userId,
              timestamp: new Date(),
            },
            deliveryStatus: 'pending',
          });

          void enqueueAutomations({
            trigger: 'approval.approved',
            organizationId: tenantContext.organizationId,
            workspaceId: request.workspaceId,
            title: contentItem.title || 'Post',
            text: contentItem.notes || '',
          }).catch(() => undefined);
        }
      }

      return { request, step: currentStep };
    }

    return { request, step: currentStep };
  }

  /**
   * Helper to verify if user matches step actor criteria.
   */
  private isUserAuthorizedForStep(
    userId: string,
    tenantContext: TenantContext,
    assignedActors: ApprovalActorDefinition[]
  ): boolean {
    if (tenantContext.orgRole === 'owner') return true; // Owner can override

    for (const actor of assignedActors) {
      if (actor.type === 'user' && actor.id === userId) return true;
      if (actor.type === 'org_role' && (tenantContext.orgRole === actor.id || tenantContext.orgRole === 'admin')) {
        return true;
      }
      if (
        actor.type === 'workspace_role' &&
        (tenantContext.workspaceRole === actor.id || tenantContext.workspaceRole === 'manager')
      ) {
        return true;
      }
    }
    return false;
  }

  /**
   * Lists pending approval requests waiting for action by the user.
   */
  async listPendingApprovalsForUser(
    userId: string,
    tenantContext: TenantContext
  ): Promise<any[]> {
    const inProgressSteps = await ApprovalStepModel.find({
      organizationId: tenantContext.organizationId,
      status: 'in_progress',
    });

    const matchingStepIds = inProgressSteps
      .filter((s) => this.isUserAuthorizedForStep(userId, tenantContext, s.assignedActors))
      .map((s) => s.approvalRequestId);

    if (matchingStepIds.length === 0) return [];

    return ApprovalRequestModel.find({
      _id: { $in: matchingStepIds },
      status: 'pending',
    })
      .sort({ requestedAt: -1 })
      .exec();
  }

  /**
   * Lists approval requests for content item.
   */
  async listApprovalRequests(
    tenantContext: TenantContext,
    contentId: string
  ): Promise<IApprovalRequestDocument[]> {
    return ApprovalRequestModel.find({
      contentItemId: contentId,
      organizationId: tenantContext.organizationId,
    })
      .sort({ requestedAt: -1 })
      .exec();
  }

  /**
   * Lists all approval requests for the organization/workspace.
   */
  async listAllRequests(
    tenantContext: TenantContext,
    filters?: { status?: string; workspaceId?: string }
  ): Promise<any[]> {
    const query: any = {
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    };
    if (tenantContext.workspaceId) {
      query.workspaceId = tenantContext.workspaceId;
    }
    if (filters?.status && filters.status !== 'all') {
      query.status = filters.status;
    }
    const requests = await ApprovalRequestModel.find(query)
      .sort({ requestedAt: -1 })
      .lean()
      .exec();

    const contentIds = requests.map((r) => r.contentItemId).filter(Boolean);
    const [contentItems, contentVersions] = await Promise.all([
      ContentItemModel.find({ _id: { $in: contentIds } }).lean(),
      ContentVersionModel.find({ contentItemId: { $in: contentIds } }).sort({ version: -1 }).lean(),
    ]);

    const contentMap = new Map(contentItems.map((c) => [c._id.toString(), c]));
    const versionMap = new Map();
    for (const v of contentVersions) {
      const key = `${v.contentItemId}_${v.version}`;
      if (!versionMap.has(key)) versionMap.set(key, v);
    }

    return requests.map((r: any) => {
      const item: any = contentMap.get(r.contentItemId.toString());
      const version: any = versionMap.get(`${r.contentItemId}_${r.contentVersion}`);
      return {
        ...r,
        contentItem: item || null,
        contentSnapshot: version?.snapshot || { text: item?.title || 'Post Content' },
      };
    });
  }
}

export const approvalService = new ApprovalService();
