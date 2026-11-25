import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createReportSchema, reportScheduleSchema } from '@voxera/validation';
import { ReportsController } from './reports.controller';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();
const controller = new ReportsController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('reports:read'),
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);
router.post(
  '/',
  requirePlanFeature('reports', { write: true }),
  requirePermission('reports:create'),
  validate(createReportSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.create(req, res, next)
);
router.get(
  '/:reportId',
  requirePermission('reports:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getById(req, res, next)
);
router.patch(
  '/:reportId',
  requirePlanFeature('reports', { write: true }),
  requirePermission('reports:update'),
  (req: Request, res: Response, next: NextFunction) => controller.update(req, res, next)
);
router.delete(
  '/:reportId',
  requirePlanFeature('reports', { write: true }),
  requirePermission('reports:delete'),
  (req: Request, res: Response, next: NextFunction) => controller.delete(req, res, next)
);
router.post(
  '/:reportId/schedule',
  requirePlanFeature('reports', { write: true }),
  requirePermission('reports:update'),
  validate(reportScheduleSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.updateSchedule(req, res, next)
);

export default router;
