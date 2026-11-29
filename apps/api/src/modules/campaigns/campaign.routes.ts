import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { campaignIdParamSchema, createCampaignSchema } from '@voxera/validation';
import { CampaignController } from './campaign.controller';

const router: Router = Router();
const controller = new CampaignController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('content:read'),
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);
router.post(
  '/',
  requirePermission('content:create'),
  validate(createCampaignSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.create(req, res, next)
);
router.delete(
  '/:campaignId',
  requirePermission('content:delete'),
  validate(campaignIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => controller.remove(req, res, next)
);

export default router;
