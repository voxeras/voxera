import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { AdvocacyController } from './advocacy.controller';

const router: Router = Router();
const controller = new AdvocacyController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/packs',
  requirePermission('content:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listPacks(req, res, next)
);
router.post(
  '/packs',
  requirePermission('content:create'),
  (req: Request, res: Response, next: NextFunction) => controller.createPack(req, res, next)
);
router.get(
  '/accounts',
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listAccounts(req, res, next)
);
router.post(
  '/accounts/:accountId/purpose',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.bindAccount(req, res, next)
);
router.post(
  '/share',
  requirePermission('publishing:create'),
  (req: Request, res: Response, next: NextFunction) => controller.share(req, res, next)
);
router.get(
  '/leaderboard',
  requirePermission('content:read'),
  (req: Request, res: Response, next: NextFunction) => controller.leaderboard(req, res, next)
);

export default router;
