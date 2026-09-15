import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { listAuditLogsSchema } from '@voxera/validation';
import { AuditController } from './audit.controller';

const router: Router = Router();
const controller = new AuditController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('audit_logs:read'),
  validate(listAuditLogsSchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);

// BUG-006 FIX: /api/v1/audit/logs alias (was returning 404)
router.get(
  '/logs',
  requirePermission('audit_logs:read'),
  validate(listAuditLogsSchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => controller.list(req, res, next)
);

export default router;
