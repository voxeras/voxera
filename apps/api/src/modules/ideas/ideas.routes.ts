import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { ideasService } from './ideas.service';

const router: Router = Router();
router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('content:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await ideasService.list(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || ''
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/generate',
  requirePermission('content:create'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await ideasService.generate(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id,
        req.tenantContext,
        String(req.body.prompt || '')
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
