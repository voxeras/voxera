import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { requirePlanFeature } from '../billing/require-plan';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { InboxSettingsModel } from '@voxera/db/models/inbox-settings.model';
import { KnowledgeArticleModel } from '@voxera/db/models/knowledge-article.model';
import { getInboxSettings } from './automated-reply';
import { ChatbotFlowModel } from '@voxera/db/models/chatbot-flow.model';
import { validateFlow } from './chatbot-engine';
import { simulateFlow } from './chatbot.service';
import { INTENTS } from './rules';

const router: Router = Router();
router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('inbox'));

const handle =
  (fn: (req: Request) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json({ success: true, data: await fn(req) });
    } catch (err) {
      next(err);
    }
  };

function scope(req: Request) {
  const workspaceId = req.tenantContext!.workspaceId;
  if (!workspaceId) throw new BadRequestError('Select a workspace first');
  return { organizationId: req.tenantContext!.organizationId, workspaceId };
}

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use 24-hour time like 09:00');
const settingsSchema = z.object({
  timezone: z.string().refine((tz) => {
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: tz });
      return true;
    } catch {
      return false;
    }
  }, 'Unknown time zone'),
  businessHours: z.array(z.object({ day: z.number().int().min(0).max(6), start: time, end: time })).max(14),
  away: z.object({ enabled: z.boolean(), text: z.string().max(1000) }),
  sla: z.object({
    enabled: z.boolean(),
    minutes: z.object({ low: z.number().int().min(5).max(10080), normal: z.number().int().min(5).max(10080), high: z.number().int().min(5).max(10080), urgent: z.number().int().min(1).max(10080) }),
  }),
  automatedFooter: z.string().max(80),
});

router.get('/settings', requirePermission('inbox:read'), handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  return getInboxSettings(organizationId, workspaceId);
}));

router.put('/settings', requirePlanFeature('inbox', { write: true }), requirePermission('inbox:update'), handle(async (req) => {
  const body = settingsSchema.parse(req.body);
  if (body.away.enabled && !body.away.text.trim()) throw new BadRequestError('Write the away message, or turn it off');
  const { organizationId, workspaceId } = scope(req);
  return InboxSettingsModel.findOneAndUpdate({ workspaceId }, { $set: { ...body, organizationId, workspaceId } }, { upsert: true, returnDocument: 'after' });
}));

const articleSchema = z.object({ title: z.string().trim().min(2).max(160), body: z.string().trim().min(2).max(8000), enabled: z.boolean().default(true) });
const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid id');

router.get('/knowledge', requirePermission('inbox:read'), handle(async (req) => {
  const { workspaceId } = scope(req);
  return KnowledgeArticleModel.find({ workspaceId }).sort({ updatedAt: -1 }).lean();
}));

router.post('/knowledge', requirePlanFeature('inbox', { write: true }), requirePermission('inbox:update'), handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  if ((await KnowledgeArticleModel.countDocuments({ workspaceId })) >= 200) throw new BadRequestError('A workspace can have up to 200 articles');
  return KnowledgeArticleModel.create({ ...articleSchema.parse(req.body), organizationId, workspaceId });
}));

router.put('/knowledge/:id', requirePlanFeature('inbox', { write: true }), requirePermission('inbox:update'), handle(async (req) => {
  const { workspaceId } = scope(req);
  const doc = await KnowledgeArticleModel.findOneAndUpdate({ _id: objectId.parse(req.params.id), workspaceId }, articleSchema.parse(req.body), { returnDocument: 'after' });
  if (!doc) throw new NotFoundError('Article not found');
  return doc;
}));

router.delete('/knowledge/:id', requirePlanFeature('inbox', { write: true }), requirePermission('inbox:update'), handle(async (req) => {
  const { workspaceId } = scope(req);
  const r = await KnowledgeArticleModel.deleteOne({ _id: objectId.parse(req.params.id), workspaceId });
  if (!r.deletedCount) throw new NotFoundError('Article not found');
  return { deleted: true };
}));

// ---- Chatbot flows ----

const stepId = z.string().trim().min(1).max(40).regex(/^[\w-]+$/, 'Step ids use letters, numbers, - and _');
const nextId = stepId.nullable();
const text = z.string().max(1000);
const stepSchema = z.discriminatedUnion('type', [
  z.object({ id: stepId, type: z.literal('message'), text, next: nextId }),
  z.object({ id: stepId, type: z.literal('question'), text, options: z.array(z.object({ label: z.string().trim().min(1).max(80), next: nextId })).min(2).max(10) }),
  z.object({ id: stepId, type: z.literal('collect'), text, field: z.enum(['email', 'phone', 'name', 'order', 'text']), next: nextId }),
  z.object({ id: stepId, type: z.literal('branch'), routes: z.array(z.object({ intent: z.enum(INTENTS), next: nextId })).max(INTENTS.length), defaultNext: nextId }),
  z.object({ id: stepId, type: z.literal('lookup'), foundNext: nextId, notFoundNext: nextId }),
  z.object({ id: stepId, type: z.literal('handoff'), text, tag: z.string().trim().max(40).nullable() }),
  z.object({ id: stepId, type: z.literal('end'), text }),
]);
const flowSchema = z.object({
  name: z.string().trim().min(2).max(80),
  enabled: z.boolean().default(false),
  trigger: z.object({
    type: z.enum(['keyword', 'new_conversation']),
    keywords: z.array(z.string().trim().min(1).max(40)).max(20).default([]),
    providers: z.array(z.string().max(30)).max(20).default([]),
  }),
  steps: z.array(stepSchema).min(1).max(40),
  startStepId: stepId,
  timeoutMinutes: z.number().int().min(5).max(1440).default(60),
});

function parseFlow(body: unknown) {
  const flow = flowSchema.parse(body);
  if (flow.trigger.type === 'keyword' && !flow.trigger.keywords.length) throw new BadRequestError('Add at least one keyword, or start the flow on new conversations');
  const problems = validateFlow(flow as never);
  if (problems.length) throw new BadRequestError(problems.join('. '));
  return flow;
}

router.get('/flows', requirePermission('inbox:read'), handle(async (req) => {
  const { workspaceId } = scope(req);
  return ChatbotFlowModel.find({ workspaceId }).sort({ createdAt: 1 }).lean();
}));

router.post('/flows', requirePlanFeature('inbox', { write: true }), requirePermission('inbox:update'), handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  if ((await ChatbotFlowModel.countDocuments({ workspaceId })) >= 20) throw new BadRequestError('A workspace can have up to 20 chatbot flows');
  return ChatbotFlowModel.create({ ...parseFlow(req.body), organizationId, workspaceId, createdBy: req.user!.id });
}));

router.put('/flows/:id', requirePlanFeature('inbox', { write: true }), requirePermission('inbox:update'), handle(async (req) => {
  const { workspaceId } = scope(req);
  const doc = await ChatbotFlowModel.findOneAndUpdate({ _id: objectId.parse(req.params.id), workspaceId }, { $set: parseFlow(req.body) }, { returnDocument: 'after' });
  if (!doc) throw new NotFoundError('Flow not found');
  return doc;
}));

router.delete('/flows/:id', requirePlanFeature('inbox', { write: true }), requirePermission('inbox:update'), handle(async (req) => {
  const { workspaceId } = scope(req);
  const r = await ChatbotFlowModel.deleteOne({ _id: objectId.parse(req.params.id), workspaceId });
  if (!r.deletedCount) throw new NotFoundError('Flow not found');
  return { deleted: true };
}));

// Try a flow with typed messages. Nothing is sent; intent branches use AI credits.
router.post('/flows/simulate', requirePermission('inbox:read'), handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  const body = z.object({ flow: z.unknown(), messages: z.array(z.string().max(1000)).min(1).max(20), buttons: z.boolean().default(false) }).parse(req.body);
  const flow = parseFlow({ ...(body.flow as object), name: (body.flow as { name?: string })?.name || 'Preview' });
  return simulateFlow(organizationId, workspaceId, flow as never, body.messages, body.buttons);
}));

export const inboxAutomationRoutes = router;
