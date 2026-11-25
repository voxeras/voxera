import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { clientLinkService } from './client-link.service';

const router: Router = Router();

router.post(
  '/api/v1/approval-requests/:requestId/client-link',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await clientLinkService.createLink(req.tenantContext.organizationId, req.params.requestId);
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/api/v1/client-view',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.tenantContext?.workspaceId) throw new BadRequestError('Workspace context is required');
      const data = await clientLinkService.createWorkspaceLink(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId
      );
      res.status(201).json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
);

router.get('/api/v1/public/client/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await clientLinkService.viewWorkspace(req.params.token);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post('/api/v1/public/client/:token/approvals/:requestId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const action = req.body?.action;
    if (action !== 'approved' && action !== 'changes_requested') {
      res.status(400).json({ success: false, message: 'Choose approve or request changes' });
      return;
    }
    const data = await clientLinkService.decideWorkspace(req.params.token, req.params.requestId, action, req.body?.comment);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.get('/api/v1/public/client/:token/report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pdf = await clientLinkService.workspaceReportPdf(req.params.token);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="voxera-client-report.pdf"');
    res.send(pdf);
  } catch (error) {
    next(error);
  }
});

router.get('/api/v1/public/approvals/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const data = await clientLinkService.view(req.params.token);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.post('/api/v1/public/approvals/:token', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const action = req.body?.action;
    if (action !== 'approved' && action !== 'changes_requested') {
      res.status(400).json({ success: false, message: 'Choose approve or request changes' });
      return;
    }
    const data = await clientLinkService.decide(req.params.token, action, req.body?.comment);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
});

router.get('/api/v1/public/approvals/:token/report', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const pdf = await clientLinkService.reportPdf(req.params.token);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', 'attachment; filename="voxera-approval.pdf"');
    res.send(pdf);
  } catch (error) {
    next(error);
  }
});

export default router;
