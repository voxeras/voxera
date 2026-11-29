import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createListeningQuerySchema, createListeningAlertSchema } from '@voxera/validation';
import { ListeningController } from './listening.controller';
import { requirePlanFeature } from '../billing/require-plan';
import { getTopics, listDigests } from './listening-insights';
import { BadRequestError } from '../../common/errors';

const router: Router = Router();
const controller = new ListeningController();

router.use(authenticate);
router.use(resolveTenantContext);
router.use(requirePlanFeature('listening'));

router.get(
  '/',
  requirePermission('listening:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listStreams(req, res, next)
);
router.get(
  '/streams',
  requirePermission('listening:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listStreams(req, res, next)
);
router.post(
  '/streams',
  requirePlanFeature('listening', { write: true }),
  requirePermission('listening:create'),
  validate(createListeningQuerySchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createStream(req, res, next)
);
function tenant(req: Request) {
  const workspaceId = req.tenantContext?.workspaceId;
  if (!workspaceId) throw new BadRequestError('Select a workspace first');
  return { organizationId: req.tenantContext!.organizationId, workspaceId };
}

// AI topics for a stream (cached 6 hours; ?refresh=1 recomputes, which uses AI credits).
router.get('/streams/:streamId/topics', requirePermission('listening:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = tenant(req);
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 90);
    res.json({ success: true, data: await getTopics(organizationId, workspaceId, req.params.streamId!, req.user!.id, days, req.query.refresh === '1') });
  } catch (err) {
    next(err);
  }
});

router.get('/streams/:streamId/digests', requirePermission('listening:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = tenant(req);
    res.json({ success: true, data: await listDigests(organizationId, workspaceId, req.params.streamId!) });
  } catch (err) {
    next(err);
  }
});

router.get(
  '/streams/:streamId',
  requirePermission('listening:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getStream(req, res, next)
);
router.post(
  '/streams/:streamId/search',
  requirePlanFeature('listening', { write: true }),
  requirePermission('listening:create'),
  (req: Request, res: Response, next: NextFunction) => controller.ingestStream(req, res, next)
);
router.post(
  '/mentions/:matchId/inbox',
  requirePlanFeature('listening', { write: true }),
  requirePermission('listening:create'),
  (req: Request, res: Response, next: NextFunction) => controller.sendToInbox(req, res, next)
);
router.post(
  '/mentions/:matchId/not-relevant',
  requirePermission('listening:create'),
  (req: Request, res: Response, next: NextFunction) => controller.markIrrelevant(req, res, next)
);
router.delete(
  '/mentions/:matchId/not-relevant',
  requirePermission('listening:create'),
  (req: Request, res: Response, next: NextFunction) => controller.markIrrelevant(req, res, next)
);
router.get(
  '/feed',
  requirePermission('listening:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getFeed(req, res, next)
);
router.get(
  '/mentions',
  requirePermission('listening:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getFeed(req, res, next)
);
router.get(
  '/alerts',
  requirePermission('listening:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listAlerts(req, res, next)
);
router.post(
  '/alerts',
  requirePlanFeature('listening', { write: true }),
  requirePermission('listening:create'),
  validate(createListeningAlertSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createAlert(req, res, next)
);

export default router;
