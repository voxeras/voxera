import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { saveIntegrationSchema, toggleIntegrationSchema } from '@voxera/validation';
import { IntegrationsController } from './integrations.controller';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();
const controller = new IntegrationsController();

router.use(authenticate);
router.use(resolveTenantContext);
router.use(requirePlanFeature('integrations'));

router.get(
  '/',
  requirePermission('integrations:read'),
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);
router.put(
  '/:integrationId',
  requirePlanFeature('integrations', { write: true }),
  requirePermission('integrations:manage'),
  validate(saveIntegrationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.save(req, res, next)
);
router.post(
  '/:integrationId/test',
  requirePlanFeature('integrations', { write: true }),
  requirePermission('integrations:manage'),
  (req: Request, res: Response, next: NextFunction) => controller.testSend(req, res, next)
);
router.post(
  '/:integrationId/events',
  requirePlanFeature('integrations', { write: true }),
  requirePermission('integrations:manage'),
  (req: Request, res: Response, next: NextFunction) => controller.setEvents(req, res, next)
);
router.get(
  '/shopify/products',
  requirePermission('integrations:read'),
  (req: Request, res: Response, next: NextFunction) => controller.shopifyProducts(req, res, next)
);
router.get(
  '/dropbox/files',
  requirePermission('integrations:read'),
  (req: Request, res: Response, next: NextFunction) => controller.dropboxFiles(req, res, next)
);
router.post(
  '/dropbox/import',
  requirePlanFeature('integrations', { write: true }),
  requirePermission('integrations:manage'),
  (req: Request, res: Response, next: NextFunction) => controller.dropboxImport(req, res, next)
);
router.post(
  '/:integrationId/toggle',
  requirePlanFeature('integrations', { write: true }),
  requirePermission('integrations:manage'),
  validate(toggleIntegrationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.toggle(req, res, next)
);

export default router;
