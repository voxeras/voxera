import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createAutomationSchema } from '@voxera/validation';
import { AutomationsController } from './automations.controller';

const router: Router = Router();
const controller = new AutomationsController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('automations:read'),
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);
router.post(
  '/',
  requirePermission('automations:create'),
  validate(createAutomationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.create(req, res, next)
);
router.get(
  '/:automationId',
  requirePermission('automations:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getById(req, res, next)
);
router.patch(
  '/:automationId',
  requirePermission('automations:update'),
  (req: Request, res: Response, next: NextFunction) => controller.update(req, res, next)
);
router.delete(
  '/:automationId',
  requirePermission('automations:delete'),
  (req: Request, res: Response, next: NextFunction) => controller.delete(req, res, next)
);
router.get(
  '/:automationId/runs',
  requirePermission('automations:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getRuns(req, res, next)
);

export default router;
