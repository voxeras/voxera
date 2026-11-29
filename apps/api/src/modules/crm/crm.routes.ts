import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { requirePlanFeature } from '../billing/require-plan';
import { BadRequestError } from '../../common/errors';
import { config } from '../../config/index';
import { crmService } from './crm.service';

const router: Router = Router();

/** Salesforce redirects the browser here; identity comes from our signed state, not a login. */
router.get('/salesforce/callback', async (req: Request, res: Response) => {
  const web = config.appUrl || 'http://localhost:3000';
  try {
    if (req.query.error) throw new BadRequestError(String(req.query.error_description || req.query.error));
    await crmService.completeSalesforceConnect(String(req.query.code || ''), String(req.query.state || ''));
    res.redirect(`${web}/integrations?connected=salesforce`);
  } catch (err) {
    res.redirect(`${web}/integrations?error=${encodeURIComponent(err instanceof Error ? err.message : 'Salesforce sign-in failed')}`);
  }
});

/** Zendesk pushes ticket changes here. The signature, not a login, proves who it is. */
router.post('/zendesk/webhook/:connectionId', async (req: Request, res: Response) => {
  try {
    const result = await crmService.handleZendeskWebhook(
      req.params.connectionId!,
      { signature: req.header('x-zendesk-webhook-signature') || undefined, timestamp: req.header('x-zendesk-webhook-signature-timestamp') || undefined },
      (req as Request & { rawBody?: Buffer }).rawBody,
      (req.body || {}) as Record<string, unknown>
    );
    if (!result.accepted) return res.status(result.reason === 'unknown' ? 404 : 401).json({ success: false });
    return res.json({ success: true });
  } catch {
    // Zendesk retries on 5xx; a bad payload should not be retried forever.
    return res.status(200).json({ success: false });
  }
});

router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('integrations'));

const handle =
  (fn: (req: Request) => Promise<unknown>) =>
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      res.json({ success: true, data: await fn(req) });
    } catch (err) {
      next(err);
    }
  };

function scope(req: Request) {
  const workspaceId = req.tenantContext!.workspaceId;
  if (!workspaceId) throw new BadRequestError('Select a workspace first');
  return { organizationId: req.tenantContext!.organizationId, workspaceId };
}

router.get(
  '/salesforce/connect',
  requirePermission('integrations:manage'),
  handle(async (req) => {
    const { organizationId, workspaceId } = scope(req);
    return crmService.salesforceConnectUrl(organizationId, workspaceId, req.user!.id);
  })
);

router.get(
  '/conversations/:id',
  requirePermission('inbox:read'),
  handle(async (req) => {
    const { organizationId, workspaceId } = scope(req);
    return crmService.status(organizationId, workspaceId, req.params.id!);
  })
);

router.post(
  '/conversations/:id/zendesk-ticket',
  requirePermission('inbox:update'),
  handle(async (req) => {
    const body = z.object({ subject: z.string().max(200).optional(), priority: z.enum(['low', 'normal', 'high', 'urgent']).optional() }).parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return crmService.createZendeskTicket(organizationId, workspaceId, req.params.id!, body);
  })
);

router.post(
  '/conversations/:id/salesforce-lead',
  requirePermission('inbox:update'),
  handle(async (req) => {
    const body = z
      .object({ firstName: z.string().max(40).optional(), lastName: z.string().max(80).optional(), company: z.string().max(255).optional(), email: z.string().email().optional() })
      .parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return crmService.createSalesforceLead(organizationId, workspaceId, req.params.id!, body);
  })
);

router.post(
  '/conversations/:id/salesforce-activity',
  requirePermission('inbox:update'),
  handle(async (req) => {
    const { note } = z.object({ note: z.string().max(4000).optional() }).parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return crmService.logSalesforceActivity(organizationId, workspaceId, req.params.id!, note);
  })
);

router.post(
  '/conversations/:id/freshdesk-ticket',
  requirePermission('inbox:update'),
  handle(async (req) => {
    const body = z.object({ subject: z.string().max(200).optional(), priority: z.enum(['low', 'normal', 'high', 'urgent']).optional() }).parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return crmService.createFreshdeskTicket(organizationId, workspaceId, req.params.id!, body);
  })
);

router.post(
  '/conversations/:id/hubspot-deal',
  requirePermission('inbox:update'),
  handle(async (req) => {
    const body = z
      .object({ name: z.string().max(200).optional(), amount: z.number().nonnegative().max(1e12).optional(), email: z.string().email().optional() })
      .parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return crmService.createHubSpotDeal(organizationId, workspaceId, req.params.id!, body);
  })
);

router.post(
  '/conversations/:id/hubspot-note',
  requirePermission('inbox:update'),
  handle(async (req) => {
    const { note } = z.object({ note: z.string().max(4000).optional() }).parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return crmService.logHubSpotNote(organizationId, workspaceId, req.params.id!, note);
  })
);

router.post(
  '/zendesk/sync',
  requirePermission('integrations:manage'),
  handle(async (req) => {
    const { organizationId, workspaceId } = scope(req);
    return crmService.enableZendeskSync(organizationId, workspaceId);
  })
);

router.delete(
  '/zendesk/sync',
  requirePermission('integrations:manage'),
  handle(async (req) => {
    const { organizationId, workspaceId } = scope(req);
    return crmService.disableZendeskSync(organizationId, workspaceId);
  })
);

export const crmRoutes = router;
