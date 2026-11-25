import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createApiKeySchema, createWebhookEndpointSchema } from '@voxera/validation';
import { DeveloperController } from './developer.controller';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();
const controller = new DeveloperController();

router.use(authenticate);
router.use(resolveTenantContext);
router.use(requirePlanFeature('developer'));

// API Keys
router.get(
  '/api-keys',
  requirePermission('developer:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listApiKeys(req, res, next)
);
router.get(
  '/keys',
  requirePermission('developer:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listApiKeys(req, res, next)
);
router.post(
  '/keys',
  requirePlanFeature('developer', { write: true }),
  requirePermission('developer:create'),
  validate(createApiKeySchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createApiKey(req, res, next)
);
router.post(
  '/api-keys',
  requirePlanFeature('developer', { write: true }),
  requirePermission('developer:create'),
  validate(createApiKeySchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createApiKey(req, res, next)
);
router.delete(
  '/api-keys/:apiKeyId',
  requirePlanFeature('developer', { write: true }),
  requirePermission('developer:delete'),
  (req: Request, res: Response, next: NextFunction) => controller.deleteApiKey(req, res, next)
);

// Webhooks
router.get(
  '/webhooks',
  requirePermission('developer:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listWebhooks(req, res, next)
);
router.post(
  '/webhooks',
  requirePlanFeature('developer', { write: true }),
  requirePermission('developer:create'),
  validate(createWebhookEndpointSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createWebhook(req, res, next)
);
router.delete(
  '/webhooks/:webhookId',
  requirePlanFeature('developer', { write: true }),
  requirePermission('developer:delete'),
  (req: Request, res: Response, next: NextFunction) => controller.deleteWebhook(req, res, next)
);

export default router;
