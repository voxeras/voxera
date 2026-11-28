import { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { requirePlanFeature } from '../billing/require-plan';
import { BadRequestError } from '../../common/errors';
import { reviewService, REVIEW_PROVIDERS } from './review.service';

const router: Router = Router();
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
