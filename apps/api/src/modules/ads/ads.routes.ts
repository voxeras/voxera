import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { AdsController } from './ads.controller';

const router: Router = Router();
const controller = new AdsController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/accounts',
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listAccounts(req, res, next)
);
router.post(
  '/accounts',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.saveAccount(req, res, next)
);
router.delete(
  '/accounts/:accountId',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.removeAccount(req, res, next)
);
router.get(
  '/campaigns',
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listCampaigns(req, res, next)
);
router.post(
  '/campaigns',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.createCampaign(req, res, next)
);
router.post(
  '/campaigns/:campaignId/enable',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.enableCampaign(req, res, next)
);
router.post(
  '/campaigns/:campaignId/pause',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.pauseCampaign(req, res, next)
);
router.get(
  '/campaigns/:campaignId/insights',
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getInsights(req, res, next)
);

export default router;
