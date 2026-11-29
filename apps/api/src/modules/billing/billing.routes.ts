import { Router, Request, Response, NextFunction } from 'express';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  checkoutSessionSchema,
  portalSessionSchema,
  razorpayVerificationSchema,
} from '@voxera/validation';
import { BillingController } from './billing.controller';
import { addonService } from './addon.service';
import { ADDON_SLUGS } from '@voxera/constants';
import { z } from 'zod';
import { BadRequestError } from '../../common/errors';

const razorpayAddonSchema = z.object({
  razorpay_order_id: z.string().min(1).max(100),
  razorpay_payment_id: z.string().min(1).max(100),
  razorpay_signature: z.string().min(1).max(200),
});

function actor(req: Request) {
  const u = req.user as { id: string; name?: string; email?: string } | undefined;
  return { id: u?.id || 'unknown', name: u?.name, email: u?.email };
}

function addonSlug(req: Request) {
  const slug = String(req.params.slug || '');
  if (!(ADDON_SLUGS as string[]).includes(slug)) throw new BadRequestError('Unknown add-on');
  return slug;
}

const send = (fn: (req: Request) => Promise<unknown>) => async (req: Request, res: Response, next: NextFunction) => {
  try {
    res.json({ success: true, data: await fn(req) });
  } catch (err) {
    next(err);
  }
};

const router: Router = Router();
const controller = new BillingController();

// Public / Authenticated plan catalog with localized PPP pricing
router.get('/plans', (req: Request, res: Response, next: NextFunction) =>
  controller.getPlans(req, res, next)
);

router.use(authenticate);
router.use(resolveTenantContext);

// What the organization's plan includes. Readable by every member (no billing:read) so
// the UI can lock features up front instead of letting requests fail with 403.
router.get('/entitlements', (req: Request, res: Response, next: NextFunction) =>
  controller.getEntitlements(req, res, next)
);

router.get(
  '/subscription',
  requirePermission('billing:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getSubscription(req, res, next)
);
router.get(
  '/usage',
  requirePermission('billing:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getUsage(req, res, next)
);
router.get(
  '/quotas',
  requirePermission('billing:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getUsage(req, res, next)
);
router.get(
  '/invoices',
  requirePermission('billing:read'),
  (req: Request, res: Response, next: NextFunction) => controller.getInvoices(req, res, next)
);
router.post(
  '/checkout',
  requirePermission('billing:manage'),
  validate(checkoutSessionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createCheckout(req, res, next)
);
router.post(
  '/verify-razorpay',
  requirePermission('billing:manage'),
  validate(razorpayVerificationSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    controller.verifyRazorpayPayment(req, res, next)
);
router.post(
  '/portal',
  requirePermission('billing:manage'),
  validate(portalSessionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => controller.createPortal(req, res, next)
);
router.post(
  '/cancel',
  requirePermission('billing:manage'),
  (req: Request, res: Response, next: NextFunction) => controller.cancel(req, res, next)
);
router.post(
  '/resume',
  requirePermission('billing:manage'),
  (req: Request, res: Response, next: NextFunction) => controller.resume(req, res, next)
);

// ---- Add-ons ----
router.get(
  '/addons',
  requirePermission('billing:read'),
  send((req) => addonService.list(req.tenantContext!.organizationId))
);
router.post(
  '/addons/verify-razorpay',
  requirePermission('billing:manage'),
  validate(razorpayAddonSchema, 'body'),
  send((req) => addonService.confirmRazorpay(req.tenantContext!.organizationId, req.body, actor(req)))
);
router.post(
  '/addons/:slug',
  requirePermission('billing:manage'),
  send((req) => addonService.buy(req.tenantContext!.organizationId, addonSlug(req), actor(req)))
);
router.delete(
  '/addons/:slug',
  requirePermission('billing:manage'),
  send((req) => addonService.cancel(req.tenantContext!.organizationId, addonSlug(req), actor(req)))
);

export default router;
