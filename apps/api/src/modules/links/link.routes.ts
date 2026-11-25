import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { linkService } from './link.service';

const router: Router = Router();

router.post(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('content:create'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      if (!url) throw new BadRequestError('A link is required.');
      const data = await linkService.create(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || null,
        url
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('publications:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const raw = typeof req.query.codes === 'string' ? req.query.codes : '';
      const codes = raw
        .split(',')
        .map((code) => code.trim())
        .filter(Boolean);
      const data = await linkService.counts(req.tenantContext.organizationId, codes);
      res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

export default router;

export async function bioPage(req: Request, res: Response, next: NextFunction) {
  try {
    const data = await linkService.bioPage(req.params.orgSlug, req.params.workspaceSlug);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

export async function openShortLink(req: Request, res: Response, next: NextFunction) {
  try {
    const destination = await linkService.open(req.params.code);
    res.json({ success: true, data: { destination } });
  } catch (error) {
    next(error);
  }
}
