import mongoose from 'mongoose';
import { SubscriptionModel } from '../../database/models/subscription.model';
import { QuotaUsageModel } from '../../database/models/quota-usage.model';
import { WorkspaceModel } from '../../database/models/workspace.model';
import { OrganizationMembershipModel } from '../../database/models/organization-membership.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { BillingCustomerModel } from '../../database/models/billing-customer.model';
import { OrganizationModel } from '../../database/models/organization.model';
import { AuditLogModel } from '../../database/models/audit-log.model';
import { BillingProviderFactory } from './billing-provider.factory';
import { getPppPricingForCountry, BASE_PLANS_USD } from '@voxera/constants';
import { config } from '../../config/index';
import { NotFoundError, BadRequestError } from '../../common/errors';

export { BASE_PLANS_USD as DEFAULT_PLANS };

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

    const planSlug = sub.planId.replace('plan_', '');
    const planConfig = BASE_PLANS_USD.find((p) => p.slug === planSlug) || BASE_PLANS_USD[0];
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
    const planSlug = sub?.planId?.replace('plan_', '') || 'free';
    const planConfig = BASE_PLANS_USD.find((p) => p.slug === planSlug) || BASE_PLANS_USD[0];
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
    countryCode: string = 'IN'
  ) {
    const planConfig = BASE_PLANS_USD.find((p) => p.slug === planSlug) || BASE_PLANS_USD[0];
    const limits = planConfig.limits;
    const planName = planConfig.name;

    const priceMonthly =
      currency.toUpperCase() === 'INR'
        ? planSlug === 'pro'
          ? 3999
          : planSlug === 'business'
          ? 9999
          : planSlug === 'enterprise'
          ? 24999
          : 0
        : planConfig.priceMonthly;

    const sub = await SubscriptionModel.findOneAndUpdate(
      { organizationId },
      {
        $set: {
          planId: `plan_${planSlug}`,
          planName,
          status: 'active',
          provider: 'razorpay',
          currency: currency.toUpperCase(),
          countryCode: countryCode.toUpperCase(),
          priceMonthly,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * (planSlug === 'free' ? 365 : 30)),
          cancelAtPeriodEnd: false,
        },
      },
      { new: true, upsert: true }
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

    return sub;
  }

  /**
   * Retrieves invoice history.
   */
  public async getInvoices(organizationId: string) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    const currency = sub?.currency || 'USD';
    const amount = sub?.priceMonthly || 79.0;

    return [
      {
        id: 'inv-1',
        invoiceNumber: 'INV-2026-0801',
        amount,
        currency,
        status: 'paid',
        issuedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString(),
      },
      {
        id: 'inv-2',
        invoiceNumber: 'INV-2026-0701',
        amount,
        currency,
        status: 'paid',
        issuedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 38).toISOString(),
      },
    ];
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
      // Mock customer ID in dev/test when gateway is not configured
      const mockCustomerId = `cus_${providerName}_${organizationId.slice(0, 12)}`;
      await BillingCustomerModel.create({
        organizationId,
        provider: providerName,
        providerCustomerId: mockCustomerId,
        email: org?.billingEmail || `${org?.slug || 'org'}@example.com`,
        name: org?.name || 'Organization',
      });
      return mockCustomerId;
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
    const planSlug = params.planSlug || 'pro';
    const billingInterval = params.billingInterval || 'monthly';

    // Calculate localized PPP amount
    const localizedCatalog = getPppPricingForCountry(countryCode, currency);
    const selectedPlan =
      localizedCatalog.plans.find((p) => p.slug === planSlug) || localizedCatalog.plans[1];
    const amount =
      billingInterval === 'yearly' ? selectedPlan.priceYearly : selectedPlan.priceMonthly;

    const { provider, resolvedGateway } = BillingProviderFactory.resolveProvider({
      gateway: params.gateway,
      currency,
      countryCode,
    });

    const customerId = await this.getOrCreateCustomerId(organizationId, resolvedGateway);

    const sUrl =
      params.successUrl ||
      `${config.corsOrigin}/app/settings/billing?status=success&gateway=${resolvedGateway}`;
    const cUrl =
      params.cancelUrl || `${config.corsOrigin}/app/settings/billing?status=cancelled`;

    if (!provider) {
      // Mock session in dev / test
      if (resolvedGateway === 'razorpay') {
        return {
          sessionId: `order_mock_${Date.now()}`,
          razorpayOrderId: `order_mock_${Date.now()}`,
          keyId: 'rzp_test_mock_sandbox',
          amount: amount * 100,
          currency,
          gateway: 'razorpay' as const,
        };
      }
      return {
        sessionId: `cs_mock_${Date.now()}`,
        url: `${sUrl}&mock_session=1`,
        gateway: 'stripe' as const,
      };
    }

    return provider.createCheckoutSession({
      customerId,
      planSlug,
      priceId: params.priceId,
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
    if (razorpay) {
      if (paymentData.razorpay_order_id) {
        const isValid = razorpay.verifyPaymentSignature({
          razorpay_order_id: paymentData.razorpay_order_id,
          razorpay_payment_id: paymentData.razorpay_payment_id,
          razorpay_signature: paymentData.razorpay_signature,
        });
        if (!isValid) {
          throw new BadRequestError('Invalid Razorpay payment signature');
        }
      }
    }

    const planSlug = paymentData.planSlug || 'pro';
    const planName = planSlug === 'business' ? 'Business Plan' : 'Professional Plan';

    const sub = await SubscriptionModel.findOneAndUpdate(
      { organizationId },
      {
        $set: {
          planId: `plan_${planSlug}`,
          planName,
          status: 'active',
          provider: 'razorpay',
          currency: 'INR',
          countryCode: 'IN',
          gatewaySubscriptionId:
            paymentData.razorpay_subscription_id || paymentData.razorpay_payment_id,
          currentPeriodStart: new Date(),
          currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * 30),
          cancelAtPeriodEnd: false,
        },
      },
      { new: true, upsert: true }
    );

    await AuditLogModel.create({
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
    });

    return { success: true, subscription: sub };
  }

  public async createPortalSession(organizationId: string, returnUrl?: string) {
    const sub = await SubscriptionModel.findOne({ organizationId, deletedAt: null });
    const providerName = sub?.provider || 'stripe';
    const customerId = await this.getOrCreateCustomerId(organizationId, providerName);

    const { provider } = BillingProviderFactory.resolveProvider({ gateway: providerName });
    const rUrl = returnUrl || `${config.corsOrigin}/app/settings/billing`;

    if (!provider || !provider.createPortalSession) {
      return { url: `${rUrl}?mock_portal=1` };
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

    await AuditLogModel.create({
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
    });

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

    await AuditLogModel.create({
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
    });

    return { success: true, message: 'Subscription successfully resumed' };
  }
}

export const billingService = new BillingService();
