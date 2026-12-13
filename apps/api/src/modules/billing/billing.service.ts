import mongoose from 'mongoose';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { QuotaUsageModel } from '@voxera/db/models/quota-usage.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { BillingCustomerModel } from '@voxera/db/models/billing-customer.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { AuditLogModel } from '@voxera/db/models/audit-log.model';
import { auditEntry } from '../audit/audit-entry';
import { BillingProviderFactory } from './billing-provider.factory';
import { getPppPricingForCountry, BASE_PLANS_USD, getBasePlan, normalizePlanSlug } from '@voxera/constants';
import { syncOrganizationBillingFields } from './entitlement.service';
import { config } from '../../config/index';
import { NotFoundError, BadRequestError } from '../../common/errors';

export { BASE_PLANS_USD as DEFAULT_PLANS };

function sameOriginUrl(url: string | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const allowed = new URL(config.corsOrigin.split(',')[0].trim()).origin;
    return new URL(url).origin === allowed ? url : undefined;
  } catch {
    return undefined;
  }
}

export class BillingService {
  /**
   * Retrieves localized plans with Purchasing Power Parity (PPP) pricing.
   * If called with no arguments, returns standard plan array for backwards compatibility.
   */
  public async getPlans(countryCode?: string, currency?: string) {
    if (!countryCode && !currency) {
      return BASE_PLANS_USD;
    }
    return getPppPricingForCountry(countryCode, currency);
  }

  /**
   * Retrieves active organization subscription.
   */
  public async getSubscription(organizationId: string) {
    let sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });

    if (!sub) {
      sub = await SubscriptionModel.create({
        organizationId,
        planId: 'plan_free',
        planName: 'Starter (Free)',
        status: 'active',
        provider: 'razorpay',
        currency: 'INR',
        countryCode: 'IN',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * 365),
        priceMonthly: 0,
      });
    }

    const planConfig = getBasePlan(sub.planId);
    const limits = planConfig.limits;

    return {
      planId: sub.planId,
      planName: sub.planName,
      status: sub.status,
      provider: sub.provider || 'razorpay',
      currency: sub.currency || 'INR',
      countryCode: sub.countryCode || 'IN',
      currentPeriodEnd: sub.currentPeriodEnd
        ? sub.currentPeriodEnd.toISOString()
        : new Date().toISOString(),
      cancelAtPeriodEnd: sub.cancelAtPeriodEnd ?? false,
      priceMonthly: sub.priceMonthly ?? planConfig.priceMonthly,
      seatsCount: limits.members,
      workspacesLimit: limits.workspaces,
      accountsLimit: limits.socialAccounts,
    };
  }

  /**
   * Retrieves quota usage counters dynamically aligned with plan limits.
   */
  public async getUsage(organizationId: string) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    const planConfig = getBasePlan(sub?.planId);
    const limits = planConfig.limits;

    const currentMonth = new Date().toISOString().slice(0, 7);
    let quota = await QuotaUsageModel.findOne({ organizationId, periodMonth: currentMonth });

    if (!quota) {
      quota = await QuotaUsageModel.create({
        organizationId,
        periodMonth: currentMonth,
        aiCreditsUsed: 0,
        aiCreditsLimit: limits.aiCredits,
        storageUsedBytes: 0,
        storageLimitBytes: limits.storageMb * 1024 * 1024,
      });
    } else if (quota.aiCreditsLimit !== limits.aiCredits) {
      quota.aiCreditsLimit = limits.aiCredits;
      quota.storageLimitBytes = limits.storageMb * 1024 * 1024;
      await quota.save();
    }

    const membersCount = await OrganizationMembershipModel.countDocuments({
      organizationId,
      deletedAt: null,
    });
    const workspacesCount = await WorkspaceModel.countDocuments({
      organizationId,
      deletedAt: null,
    });
    const accountsCount = await SocialProviderAccountModel.countDocuments({
      organizationId,
      deletedAt: null,
    });

    return {
      membersUsed: membersCount || 1,
      membersLimit: limits.members,
      workspacesUsed: workspacesCount || 1,
      workspacesLimit: limits.workspaces,
      socialAccountsUsed: accountsCount || 0,
      socialAccountsLimit: limits.socialAccounts,
      aiCreditsUsed: quota.aiCreditsUsed,
      aiCreditsLimit: quota.aiCreditsLimit,
      storageUsedMb: Math.round(quota.storageUsedBytes / 1024 / 1024),
      storageLimitMb: limits.storageMb,
    };
  }

  /**
   * Sets or synchronizes an organization's plan and quota limits.
   */
  public async syncOrganizationPlan(
    organizationId: string,
    planSlug: string = 'free',
    currency: string = 'INR',
    countryCode: string = 'IN',
    provider: 'stripe' | 'razorpay' | 'paypal' = 'razorpay'
  ) {
    const canonicalSlug = normalizePlanSlug(planSlug);
    if (!canonicalSlug) {
      throw new BadRequestError(`Unknown plan "${planSlug}"`);
    }
    planSlug = canonicalSlug;
    const planConfig = getBasePlan(canonicalSlug);
    const limits = planConfig.limits;
    const planName = planConfig.name;

    // Price comes from the same localized catalog that checkout charges.
    const localized = getPppPricingForCountry(countryCode, currency).plans.find((p) => p.slug === canonicalSlug);
    const priceMonthly = localized?.priceMonthly ?? planConfig.priceMonthly;

    const sub = await SubscriptionModel.findOneAndUpdate(
      { organizationId },
      {
        $set: {
          planId: `plan_${planSlug}`,
          planName,
          status: 'active',
          provider,
          currency: currency.toUpperCase(),
          countryCode: countryCode.toUpperCase(),
          priceMonthly,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * (planSlug === 'free' ? 365 : 30)),
          cancelAtPeriodEnd: false,
        },
      },
      { returnDocument: 'after', upsert: true }
    );

    const currentMonth = new Date().toISOString().slice(0, 7);
    await QuotaUsageModel.findOneAndUpdate(
      { organizationId, periodMonth: currentMonth },
      {
        $set: {
          aiCreditsLimit: limits.aiCredits,
          storageLimitBytes: limits.storageMb * 1024 * 1024,
        },
      },
      { upsert: true }
    );

    await syncOrganizationBillingFields(organizationId, planConfig.slug, 'active');

    return sub;
  }

  /**
   * Retrieves invoice history.
   */
  public async getInvoices(organizationId: string) {
    void organizationId;
    return [];
  }

  /**
   * Helper to safely find organization document.
   */
  private async findOrgSafe(organizationId: string) {
    try {
      if (mongoose.Types.ObjectId.isValid(organizationId)) {
        return await OrganizationModel.findById(organizationId);
      }
      return await OrganizationModel.findOne({ _id: organizationId });
    } catch {
      return null;
    }
  }

  /**
   * Resolve or create Customer on target provider.
   */
  private async getOrCreateCustomerId(
    organizationId: string,
    providerName: 'stripe' | 'razorpay' | 'paypal'
  ): Promise<string> {
    const existing = await BillingCustomerModel.findOne({
      organizationId,
      provider: providerName,
    });
    if (existing) return existing.providerCustomerId;

    const org = await this.findOrgSafe(organizationId);

    const { provider } = BillingProviderFactory.resolveProvider({ gateway: providerName });

    if (!provider) {
      throw new BadRequestError(
        `${providerName} is not configured. A billing customer is only created after the gateway returns one.`
      );
    }

    const customer = await provider.createCustomer(
      org?.billingEmail || `${org?.slug || 'org'}@example.com`,
      org?.name || 'Organization',
      { organizationId }
    );

    await BillingCustomerModel.create({
      organizationId,
      provider: providerName,
      providerCustomerId: customer.id,
      email: org?.billingEmail || undefined,
      name: org?.name || 'Organization',
    });

    return customer.id;
  }

  /**
   * Initiates multi-gateway checkout session (Stripe or Razorpay).
   */
  public async createCheckoutSession(
    organizationId: string,
    paramsOrPriceId:
      | string
      | {
          priceId?: string;
          planSlug?: string;
          gateway?: 'stripe' | 'razorpay' | 'paypal' | 'auto';
          currency?: string;
          countryCode?: string;
          billingInterval?: 'monthly' | 'yearly';
          successUrl?: string;
          cancelUrl?: string;
        },
    legacySuccessUrl?: string,
    legacyCancelUrl?: string
  ) {
    const params =
      typeof paramsOrPriceId === 'string'
        ? {
            priceId: paramsOrPriceId,
            planSlug: 'pro',
            successUrl: legacySuccessUrl,
            cancelUrl: legacyCancelUrl,
          }
        : paramsOrPriceId;

    const org = await this.findOrgSafe(organizationId);

    const countryCode = params.countryCode || 'US';
    const currency = params.currency || (countryCode === 'IN' ? 'INR' : 'USD');
    const planSlug = normalizePlanSlug(params.planSlug || 'pro');
    if (!planSlug) {
      throw new BadRequestError(`Unknown plan "${params.planSlug}"`);
    }
    if (planSlug === 'free') {
      throw new BadRequestError('The free plan does not need checkout.');
    }
    const billingInterval = params.billingInterval || 'monthly';

    // Calculate localized PPP amount. Never fall back to a different plan's price.
    const localizedCatalog = getPppPricingForCountry(countryCode, currency);
    const selectedPlan = localizedCatalog.plans.find((p) => p.slug === planSlug);
    if (!selectedPlan) {
      throw new BadRequestError(`Plan "${planSlug}" is not available in ${currency}.`);
    }
    const amount =
      billingInterval === 'yearly' ? selectedPlan.priceYearly : selectedPlan.priceMonthly;

    const { provider, resolvedGateway } = BillingProviderFactory.resolveProvider({
      gateway: params.gateway,
      currency,
      countryCode,
    });

    const customerId = await this.getOrCreateCustomerId(organizationId, resolvedGateway);

    // Only redirect back to our own web app; never to a URL the client supplies elsewhere.
    const sUrl =
      sameOriginUrl(params.successUrl) ||
      `${config.corsOrigin}/settings/billing?status=success&gateway=${resolvedGateway}`;
    const cUrl = sameOriginUrl(params.cancelUrl) || `${config.corsOrigin}/settings/billing?status=cancelled`;

    if (!provider) {
      throw new BadRequestError(
        resolvedGateway === 'razorpay'
          ? 'Razorpay is not configured. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.'
          : 'Checkout is not configured for this gateway.'
      );
    }

    return provider.createCheckoutSession({
      customerId,
      planSlug,
      amount,
      currency,
      countryCode,
      billingInterval,
      organizationId,
      organizationName: org?.name || 'Organization',
      userEmail: org?.billingEmail || `${org?.slug || 'org'}@example.com`,
      successUrl: sUrl,
      cancelUrl: cUrl,
      metadata: {
        organizationId,
        planSlug,
        billingInterval,
      },
    });
  }

  /**
   * Verifies Razorpay payment signature and activates subscription.
   */
  public async verifyRazorpayPayment(
    organizationId: string,
    paymentData: {
      razorpay_payment_id: string;
      razorpay_order_id?: string;
      razorpay_subscription_id?: string;
      razorpay_signature: string;
      planSlug?: string;
    }
  ) {
    const razorpay = BillingProviderFactory.getRazorpayProvider();
    if (!razorpay) {
      throw new BadRequestError('Razorpay is not configured');
    }
    if (!paymentData.razorpay_order_id || !paymentData.razorpay_signature) {
      throw new BadRequestError('Razorpay payment signature is required');
    }
    const isValid = razorpay.verifyPaymentSignature({
      razorpay_order_id: paymentData.razorpay_order_id,
      razorpay_payment_id: paymentData.razorpay_payment_id,
      razorpay_signature: paymentData.razorpay_signature,
    });
    if (!isValid) {
      throw new BadRequestError('Invalid Razorpay payment signature');
    }

    // The signature proves the payment, not which plan it was for. Read the plan from the
    // order's own notes (set server-side at checkout), never from the client request.
    const order = await razorpay.fetchOrder(paymentData.razorpay_order_id);
    if (order.notes?.organizationId !== organizationId) {
      throw new BadRequestError('This payment does not belong to this organization');
    }
    if (order.status !== 'paid' && !(order.amount_paid > 0)) {
      throw new BadRequestError('This order has not been paid');
    }
    const planSlug = normalizePlanSlug(order.notes?.planSlug);
    if (!planSlug || planSlug === 'free') {
      throw new BadRequestError('This order is not for a paid plan');
    }
    const sub = await this.syncOrganizationPlan(organizationId, planSlug, order.currency || 'INR', 'IN', 'razorpay');
    if (sub) {
      sub.gatewaySubscriptionId =
        paymentData.razorpay_subscription_id || paymentData.razorpay_payment_id;
      await sub.save();
    }

    await AuditLogModel.create(auditEntry({
      organizationId,
      actor: {
        id: 'system',
        name: 'System Billing Manager',
        email: 'billing@voxera.internal',
      },
      action: 'billing.subscription.activated',
      resourceType: 'subscription',
      resourceId: sub?._id?.toString() || 'sub-1',
      details: {
        provider: 'razorpay',
        planSlug,
        paymentId: paymentData.razorpay_payment_id,
      },
    }));

    return { success: true, subscription: sub };
  }

  public async createPortalSession(organizationId: string, returnUrl?: string) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    const providerName = sub?.provider || 'stripe';
    const customerId = await this.getOrCreateCustomerId(organizationId, providerName);

    const { provider } = BillingProviderFactory.resolveProvider({ gateway: providerName });
    const rUrl = returnUrl || `${config.corsOrigin}/app/settings/billing`;

    if (!provider || !provider.createPortalSession) {
      throw new BadRequestError('Billing portal is not configured for this provider');
    }

    return provider.createPortalSession(customerId, rUrl);
  }

  public async cancelSubscription(organizationId: string) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    if (!sub) throw new NotFoundError('Subscription not found');

    const providerName = sub.provider || 'stripe';
    const { provider } = BillingProviderFactory.resolveProvider({ gateway: providerName });

    if (provider && sub.subscriptionId) {
      await provider.cancelSubscription(sub.subscriptionId);
    }

    sub.cancelAtPeriodEnd = true;
    await sub.save();

    await AuditLogModel.create(auditEntry({
      organizationId,
      actor: {
        id: 'system',
        name: 'System Billing Manager',
        email: 'billing@voxera.internal',
      },
      action: 'billing.subscription.canceled',
      resourceType: 'subscription',
      resourceId: sub._id ? sub._id.toString() : 'sub_mock',
      details: { provider: providerName },
    }));

    return { success: true, message: 'Subscription will cancel at period end' };
  }

  public async resumeSubscription(organizationId: string) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    if (!sub) throw new NotFoundError('Subscription not found');

    const providerName = sub.provider || 'stripe';
    const { provider } = BillingProviderFactory.resolveProvider({ gateway: providerName });

    if (provider && sub.subscriptionId) {
      await provider.resumeSubscription(sub.subscriptionId);
    }

    sub.cancelAtPeriodEnd = false;
    await sub.save();

    await AuditLogModel.create(auditEntry({
      organizationId,
      actor: {
        id: 'system',
        name: 'System Billing Manager',
        email: 'billing@voxera.internal',
      },
      action: 'billing.subscription.resumed',
      resourceType: 'subscription',
      resourceId: sub._id ? sub._id.toString() : 'sub_mock',
      details: { provider: providerName },
    }));

    return { success: true, message: 'Subscription successfully resumed' };
  }
}

export const billingService = new BillingService();
