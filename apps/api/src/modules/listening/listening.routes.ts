import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createListeningQuerySchema, createListeningAlertSchema } from '@voxera/validation';
import { ListeningController } from './listening.controller';

const router: Router = Router();
const controller = new ListeningController();

router.use(authenticate);
router.use(resolveTenantContext);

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
  requirePermission('listening:create'),
  validate(createListeningQuerySchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createStream(req, res, next)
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
  requirePermission('listening:create'),
  validate(createListeningAlertSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createAlert(req, res, next)
);

export default router;
