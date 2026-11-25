import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { ugcService } from './ugc.service';

const router: Router = Router();
router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/',
  requirePermission('listening:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await ugcService.list(req.tenantContext.organizationId, req.tenantContext.workspaceId || '');
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/candidates',
  requirePermission('listening:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await ugcService.candidates(req.tenantContext.organizationId, req.tenantContext.workspaceId || '');
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/',
  requirePermission('listening:create'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await ugcService.save(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id,
        String(req.body.matchId || ''),
        Boolean(req.body.hasPermission)
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
