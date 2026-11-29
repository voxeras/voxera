import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { AnalyticsController } from './analytics.controller';

const router: Router = Router();
const controller = new AnalyticsController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get('/overview', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getOverview(req, res, next)
);
router.get('/social', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getChannels(req, res, next)
);
router.get('/channels', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getChannels(req, res, next)
);
router.get('/content', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getContent(req, res, next)
);
router.get('/posts', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getContent(req, res, next)
);
router.get('/posts/latest', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getLatestPosts(req, res, next)
);
router.get('/audience', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getAudience(req, res, next)
);
router.get('/suggested-hour', requirePermission('analytics:read'), (req: Request, res: Response, next: NextFunction) =>
  controller.getSuggestedHour(req, res, next)
);

export default router;
