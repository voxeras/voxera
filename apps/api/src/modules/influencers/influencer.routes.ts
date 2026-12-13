import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { requirePlanFeature } from '../billing/require-plan';
import { BadRequestError, NotFoundError } from '../../common/errors';
import { InfluencerModel } from '@voxera/db/models/influencer.model';
import { InfluencerCollaborationModel } from '@voxera/db/models/influencer-collaboration.model';
import { COLLAB_STATUSES, INFLUENCER_STAGES, influencerService } from './influencer.service';
import { discoveryService } from './discovery/discovery.service';
import { CREATOR_NETWORKS } from './discovery/types';

const router: Router = Router();
router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('influencers'));

const read = requirePermission('content:read');
const write = [requirePlanFeature('influencers', { write: true }), requirePermission('content:update')];

const handle =
  (fn: (req: Request) => Promise<unknown>, status = 200) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.status(status).json({ success: true, data: await fn(req) });
    } catch (err) {
      next(err);
    }
  };

function scope(req: Request) {
  const workspaceId = req.tenantContext!.workspaceId;
  if (!workspaceId) throw new BadRequestError('Select a workspace first');
  return { organizationId: req.tenantContext!.organizationId, workspaceId };
}

const objectId = z.string().regex(/^[0-9a-f]{24}$/i, 'Invalid id');
const money = z.object({ amount: z.number().min(0).max(100_000_000), currency: z.string().length(3).toUpperCase() });
const influencerSchema = z.object({
  name: z.string().trim().min(1).max(120),
  email: z.string().email().optional().or(z.literal('').transform(() => undefined)),
  country: z.string().length(2).toUpperCase().optional().or(z.literal('').transform(() => undefined)),
  handles: z.array(z.object({ provider: z.string().min(1).max(30), handle: z.string().trim().min(1).max(80), url: z.string().url().optional(), followers: z.number().int().min(0).optional() })).max(10).default([]),
  niches: z.array(z.string().trim().min(1).max(40)).max(10).default([]),
  stage: z.enum(INFLUENCER_STAGES).default('prospect'),
  rate: z.object({ amount: z.number().min(0), currency: z.string().length(3).toUpperCase(), per: z.string().max(30) }).optional(),
  notes: z.string().max(5000).optional(),
});

router.get('/', read, handle(async (req) => {
  const { workspaceId } = scope(req);
  const q = z.object({ stage: z.enum(INFLUENCER_STAGES).optional(), q: z.string().max(80).optional() }).parse(req.query);
  const filter: Record<string, unknown> = { workspaceId };
  if (q.stage) filter.stage = q.stage;
  if (q.q) {
    const rx = new RegExp(q.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { 'handles.handle': rx }, { niches: rx }];
  }
  return InfluencerModel.find(filter).sort({ updatedAt: -1 }).limit(500).lean();
}));

router.get('/report', read, handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  return influencerService.report(organizationId, workspaceId);
}));

// ---- Discovery (creator data vendor) ----

const network = z.enum(CREATOR_NETWORKS as [string, ...string[]]).transform((v) => v as (typeof CREATOR_NETWORKS)[number]);
const ids = z.array(z.number().int().positive()).max(10).optional();
const searchSchema = z.object({
  network,
  keywords: z.string().trim().max(200).optional(),
  followersMin: z.number().int().min(0).max(1_000_000_000).optional(),
  followersMax: z.number().int().min(0).max(1_000_000_000).optional(),
  engagementRateMin: z.number().min(0).max(1).optional(),
  creatorLocationIds: ids,
  audienceLocationIds: ids,
  language: z.string().length(2).toLowerCase().optional(),
  credibilityMin: z.number().min(0).max(1).optional(),
  page: z.number().int().min(1).max(50).default(1),
});
const externalId = z.string().trim().min(1).max(100).regex(/^[\w.-]+$/, 'Invalid creator id');

router.get('/discover/status', read, handle(async (req) => discoveryService.status(scope(req).organizationId)));

router.post('/discover/search', read, handle(async (req) => {
  const filters = searchSchema.parse(req.body || {});
  if (filters.followersMin != null && filters.followersMax != null && filters.followersMin > filters.followersMax) throw new BadRequestError('Minimum followers is above the maximum');
  return discoveryService.search(scope(req).organizationId, filters);
}));

router.get('/discover/locations', read, handle(async (req) => {
  const q = z.object({ network, q: z.string().trim().max(60) }).parse(req.query);
  return discoveryService.locations(scope(req).organizationId, q.network, q.q);
}));

router.get('/discover/profile/:network/:externalId', read, handle(async (req) => {
  return discoveryService.profile(scope(req).organizationId, network.parse(req.params.network), externalId.parse(req.params.externalId));
}));

router.post('/discover/add', ...write, handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  const body = z.object({ network, externalId }).parse(req.body || {});
  const result = await discoveryService.add(organizationId, workspaceId, req.user!.id, body.network, body.externalId);
  return { influencer: result.influencer, created: result.created };
}, 201));

router.post('/', ...write, handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  return InfluencerModel.create({ ...influencerSchema.parse(req.body), organizationId, workspaceId, ownerUserId: req.user!.id });
}, 201));

router.patch('/:id', ...write, handle(async (req) => {
  const { workspaceId } = scope(req);
  const doc = await InfluencerModel.findOneAndUpdate({ _id: objectId.parse(req.params.id), workspaceId }, influencerSchema.partial().parse(req.body), { returnDocument: 'after', runValidators: true });
  if (!doc) throw new NotFoundError('Creator not found');
  return doc;
}));

router.delete('/:id', ...write, handle(async (req) => {
  const { workspaceId } = scope(req);
  const id = objectId.parse(req.params.id);
  if (await InfluencerCollaborationModel.exists({ workspaceId, influencerId: id, status: { $nin: ['cancelled', 'paid'] } })) {
    throw new BadRequestError('This creator has open collaborations. Cancel or finish them first.');
  }
  const r = await InfluencerModel.deleteOne({ _id: id, workspaceId });
  if (!r.deletedCount) throw new NotFoundError('Creator not found');
  return { deleted: true };
}));

router.get('/:id/collaborations', read, handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  const influencerId = objectId.parse(req.params.id);
  if (!(await InfluencerModel.exists({ _id: influencerId, workspaceId }))) throw new NotFoundError('Influencer not found');
  const collabs = await InfluencerCollaborationModel.find({ workspaceId, influencerId }).sort({ createdAt: -1 }).lean();
  const { results, ga4Connected } = await influencerService.results(organizationId, workspaceId, collabs);
  return { ga4Connected, collaborations: collabs.map((c) => ({ ...c, results: results.get(String(c._id)) })) };
}));

const collabSchema = z.object({
  title: z.string().trim().min(2).max(160),
  campaignName: z.string().trim().min(2).max(80),
  campaignId: objectId.optional(),
  deliverables: z.string().trim().min(2).max(4000),
  guidelines: z.string().max(8000).optional(),
  dueDate: z.coerce.date().optional(),
  fee: money.optional(),
  destinationUrl: z.string().url(),
  provider: z.string().max(30).optional(),
  promoCode: z.string().trim().max(40).regex(/^[A-Za-z0-9_-]*$/, 'Use letters, numbers, dashes or underscores').optional(),
});

router.post('/:id/collaborations', ...write, handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  return influencerService.createCollaboration(organizationId, workspaceId, objectId.parse(req.params.id), collabSchema.parse(req.body));
}, 201));

router.patch('/collaborations/:collabId', ...write, handle(async (req) => {
  const { workspaceId } = scope(req);
  const body = z
    .object({
      status: z.enum(COLLAB_STATUSES).optional(),
      contentUrls: z.array(z.string().url()).max(20).optional(),
      promoRedemptions: z.number().int().min(0).max(10_000_000).optional(),
      fee: money.optional(),
      'brief.deliverables': z.string().max(4000).optional(),
    })
    .parse(req.body);
  const doc = await InfluencerCollaborationModel.findOneAndUpdate({ _id: objectId.parse(req.params.collabId), workspaceId }, body, { returnDocument: 'after', runValidators: true });
  if (!doc) throw new NotFoundError('Collaboration not found');
  return doc;
}));

export const influencerRoutes = router;
