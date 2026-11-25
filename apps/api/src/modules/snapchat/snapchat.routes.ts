import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { snapchatService } from './snapchat.service';

const router: Router = Router();

router.get('/callback', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const result = await snapchatService.callback(String(req.query.code || ''), String(req.query.state || ''));
    res.redirect(result.redirect);
  } catch (error) {
    next(error);
  }
});

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/status',
  requirePermission('social_accounts:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await snapchatService.status(req.tenantContext.organizationId, req.tenantContext.workspaceId || '');
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/connect',
  requirePermission('social_accounts:connect'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = snapchatService.connectUrl(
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

export default router;
