import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { canvaService } from './canva.service';

const router: Router = Router();

router.get('/callback', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const code = String(req.query.code || '');
    const state = String(req.query.state || '');
    const result = await canvaService.callback(code, state);
    res.redirect(result.redirect);
  } catch (error) {
    next(error);
  }
});

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/status',
  requirePermission('media:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await canvaService.statusAsync(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || ''
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/connect',
  requirePermission('media:upload'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = canvaService.connectUrl(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id
      );
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/import',
  requirePermission('media:upload'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await canvaService.importExport(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id,
        req.tenantContext,
        String(req.body.exportUrl || '')
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
