import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { BillingService } from './billing.service';
import { entitlementService } from './entitlement.service';

export class BillingController extends BaseController {
  constructor(private readonly billingService: BillingService = new BillingService()) {
    super();
  }

  public getPlans = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const country =
        (req.query.country as string) ||
        (req.headers['cf-ipcountry'] as string) ||
        (req.headers['x-country-code'] as string) ||
        'US';
      const currency = req.query.currency as string | undefined;

      const data = await this.billingService.getPlans(country, currency);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getEntitlements = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const entitlement = await entitlementService.getEntitlement(req.tenantContext.organizationId);
      this.ok(res, {
        planSlug: entitlement.planSlug,
        planName: entitlement.planName,
        status: entitlement.status,
        features: entitlement.features,
        addons: entitlement.addons,
        limits: entitlement.limits,
      });
    } catch (err) {
      next(err);
    }
  };

  public getSubscription = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.billingService.getSubscription(organizationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getUsage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.billingService.getUsage(organizationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getInvoices = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.billingService.getInvoices(organizationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createCheckout = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const countryCode =
        req.body.countryCode ||
        (req.headers['cf-ipcountry'] as string) ||
        (req.headers['x-country-code'] as string) ||
        'US';

      const data = await this.billingService.createCheckoutSession(organizationId, {
        priceId: req.body.priceId,
        planSlug: req.body.planSlug,
        gateway: req.body.gateway,
        currency: req.body.currency,
        countryCode,
        billingInterval: req.body.billingInterval,
        successUrl: req.body.successUrl,
        cancelUrl: req.body.cancelUrl,
      });
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public verifyRazorpayPayment = async (
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.billingService.verifyRazorpayPayment(organizationId, req.body);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createPortal = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { returnUrl } = req.body;
      const data = await this.billingService.createPortalSession(organizationId, returnUrl);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public cancel = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.billingService.cancelSubscription(organizationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public resume = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.billingService.resumeSubscription(organizationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
