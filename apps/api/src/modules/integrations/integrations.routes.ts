import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { toggleIntegrationSchema } from '@voxera/validation';
import { IntegrationsController } from './integrations.controller';

const router: Router = Router();
const controller = new IntegrationsController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('integrations:read'),
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);
router.post(
  '/:integrationId/toggle',
  requirePermission('integrations:manage'),
  validate(toggleIntegrationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.toggle(req, res, next)
);

export default router;
