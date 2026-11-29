import { z } from 'zod';
import { AdsService } from './ads.service';
import { BadRequestError } from '../../common/errors';
import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { AdsController } from './ads.controller';

const router: Router = Router();
const controller = new AdsController();

router.use(authenticate);
router.use(resolveTenantContext);

router.get(
  '/accounts',
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listAccounts(req, res, next)
);
router.post(
  '/accounts',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.saveAccount(req, res, next)
);
router.delete(
  '/accounts/:accountId',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.removeAccount(req, res, next)
);
router.get(
  '/campaigns',
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => controller.listCampaigns(req, res, next)
);
router.post(
  '/campaigns',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.createCampaign(req, res, next)
);
router.post(
  '/campaigns/:campaignId/enable',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.enableCampaign(req, res, next)
);
router.post(
  '/campaigns/:campaignId/pause',
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => controller.pauseCampaign(req, res, next)
);
router.get(
  '/campaigns/:campaignId/insights',
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getInsights(req, res, next)
);

const adsService = new AdsService();
function adsScope(req: Request) {
  const workspaceId = req.tenantContext?.workspaceId;
  if (!workspaceId) throw new BadRequestError('Select a workspace first');
  return { organizationId: req.tenantContext!.organizationId, workspaceId };
}

// Spend and results across the workspace.
router.get('/summary', requirePermission('social_accounts:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = adsScope(req);
    res.json({ success: true, data: await adsService.summary(organizationId, workspaceId) });
  } catch (error) {
    next(error);
  }
});

// Boost a published Facebook or Instagram post.
router.post('/boost', requirePermission('social_accounts:connect'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const body = z
      .object({
        publicationId: z.string().regex(/^[0-9a-f]{24}$/i),
        adAccountId: z.string().regex(/^[0-9a-f]{24}$/i),
        dailyBudget: z.number().min(1).max(100_000),
        days: z.number().int().min(1).max(90),
        country: z.string().length(2).toUpperCase(),
        ageMin: z.number().int().min(18).max(65).optional(),
        ageMax: z.number().int().min(18).max(65).optional(),
        seniorities: z.array(z.number().int().min(1).max(10)).max(10).optional(),
      })
      .refine((b) => !b.ageMin || !b.ageMax || b.ageMin <= b.ageMax, 'Minimum age must be below maximum age')
      .parse(req.body);
    const { organizationId, workspaceId } = adsScope(req);
    res.status(201).json({ success: true, data: await adsService.boostPublication(organizationId, workspaceId, req.user!.id, body) });
  } catch (err) {
    next(err);
  }
});

// Approve an over-limit boost (four-eyes: not the creator).
router.post('/campaigns/:campaignId/approve', requirePermission('approvals:approve'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { organizationId, workspaceId } = adsScope(req);
    res.json({ success: true, data: await adsService.approveCampaign(organizationId, workspaceId, req.user!.id, req.params.campaignId!) });
  } catch (err) {
    next(err);
  }
});

// Spend limit above which boosts need approval.
router.put('/accounts/:accountId/approval-threshold', requirePermission('approvals:manage'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { threshold } = z.object({ threshold: z.number().min(0).max(10_000_000) }).parse(req.body);
    const { organizationId, workspaceId } = adsScope(req);
    res.json({ success: true, data: await adsService.setApprovalThreshold(organizationId, workspaceId, req.params.accountId!, threshold) });
  } catch (err) {
    next(err);
  }
});

export default router;
