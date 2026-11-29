import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { requirePlanFeature } from '../billing/require-plan';
import { BadRequestError } from '../../common/errors';
import { config } from '../../config/index';
import { reviewService, REVIEW_PROVIDERS } from './review.service';

const router: Router = Router();

/** Trustpilot redirects the browser here; identity comes from our signed state, not a login. */
router.get('/sources/trustpilot/callback', async (req: Request, res: Response) => {
  const web = config.appUrl || 'http://localhost:3000';
  try {
    if (req.query.error) throw new BadRequestError(String(req.query.error_description || req.query.error));
    await reviewService.completeTrustpilotConnect(String(req.query.code || ''), String(req.query.state || ''));
    res.redirect(`${web}/reviews?connected=trustpilot`);
  } catch (err) {
    res.redirect(`${web}/reviews?error=${encodeURIComponent(err instanceof Error ? err.message : 'Trustpilot sign-in failed')}`);
  }
});

router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('inbox'));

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

const listQuery = z.object({
  provider: z.enum(REVIEW_PROVIDERS).optional(),
  rating: z.coerce.number().int().min(1).max(5).optional(),
  needsReply: z.enum(['true', 'false']).optional(),
  accountId: z.string().regex(/^[0-9a-f]{24}$/i).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(25),
});

router.get(
  '/',
  requirePermission('inbox:read'),
  handle(async (req) => {
    const q = listQuery.parse(req.query);
    const { organizationId, workspaceId } = scope(req);
    const result = await reviewService.list(organizationId, workspaceId, { ...q, needsReply: q.needsReply === 'true' });
    return { reviews: result.rows, accounts: result.accounts, pagination: { page: q.page, limit: q.limit, total: result.total } };
  })
);

router.get(
  '/summary',
  requirePermission('inbox:read'),
  handle(async (req) => {
    const { days } = z.object({ days: z.coerce.number().int().min(7).max(365).default(90) }).parse(req.query);
    const { organizationId, workspaceId } = scope(req);
    return reviewService.summary(organizationId, workspaceId, days);
  })
);

const daysQuery = z.object({ days: z.coerce.number().int().min(7).max(365).default(90) });

router.get(
  '/report',
  requirePermission('inbox:read'),
  handle(async (req) => {
    const { days } = daysQuery.parse(req.query);
    const { organizationId, workspaceId } = scope(req);
    return reviewService.report(organizationId, workspaceId, days);
  })
);

router.get('/report.pdf', requirePermission('inbox:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { days } = daysQuery.parse(req.query);
    const { organizationId, workspaceId } = scope(req);
    const pdf = await reviewService.reportPdf(organizationId, workspaceId, days);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="review-report-${new Date().toISOString().slice(0, 10)}.pdf"`);
    res.send(pdf);
  } catch (err) {
    next(err);
  }
});

router.get('/sources', requirePermission('inbox:read'), handle(async (req) => {
  const { organizationId, workspaceId } = scope(req);
  return reviewService.listSources(organizationId, workspaceId);
}));

router.post(
  '/sources/trustpilot/connect',
  requirePermission('social_accounts:connect'),
  handle(async (req) => {
    const { domain } = z.object({ domain: z.string().min(3).max(253) }).parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return reviewService.trustpilotConnectUrl(organizationId, workspaceId, req.user!.id, domain);
  })
);

router.post(
  '/sources/yelp',
  requirePermission('social_accounts:connect'),
  handle(async (req) => {
    const { business } = z.object({ business: z.string().min(2).max(300) }).parse(req.body || {});
    const { organizationId, workspaceId } = scope(req);
    return reviewService.addYelpSource(organizationId, workspaceId, req.user!.id, business);
  })
);

router.delete(
  '/sources/:id',
  requirePermission('social_accounts:connect'),
  handle(async (req) => {
    const { organizationId, workspaceId } = scope(req);
    return reviewService.removeSource(organizationId, workspaceId, req.params.id!);
  })
);

router.post('/sync', requirePermission('inbox:read'), handle(async (req) => reviewService.syncAll(scope(req).organizationId)));

router.post(
  '/:id/reply',
  requirePlanFeature('inbox', { write: true }),
  requirePermission('inbox:update'),
  handle(async (req) => {
    const { text } = z.object({ text: z.string() }).parse(req.body);
    const { organizationId, workspaceId } = scope(req);
    return reviewService.reply(organizationId, workspaceId, req.user!.id, req.params.id!, text);
  })
);

router.post(
  '/:id/suggestions',
  requirePermission('inbox:update'),
  handle(async (req) => {
    const { organizationId, workspaceId } = scope(req);
    return reviewService.suggestReplies(organizationId, workspaceId, req.user!.id, req.params.id!);
  })
);

export const reviewRoutes = router;
