import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createListeningQuerySchema, createListeningAlertSchema } from '@voxera/validation';
import { ListeningController } from './listening.controller';
import { requirePlanFeature } from '../billing/require-plan';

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
