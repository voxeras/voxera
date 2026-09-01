import { apiClient } from './client';

export interface PlanLimitInfo {
  workspaces: number;
  socialAccounts: number;
  members: number;
  aiCredits: number;
  storageMb: number;
}

export interface PlanInfo {
  id?: string;
  name: string;
  slug: string;
  priceMonthly: number;
  priceYearly: number;
  formattedMonthly?: string;
  formattedYearly?: string;
  currency?: string;
  currencySymbol?: string;
  discountPercentage?: number;
  priceId?: string;
  features: string[];
  limits: PlanLimitInfo;
  recommendedGateway?: 'stripe' | 'razorpay' | 'paypal';
}

export interface PlanCatalogResponse {
  country: string;
  currency: string;
  currencySymbol: string;
  tier: string;
  recommendedGateway: 'stripe' | 'razorpay' | 'paypal';
  discountPercentage: number;
  plans: PlanInfo[];
}

export interface SubscriptionInfo {
  planId: string;
  planName: string;
  status: 'active' | 'trialing' | 'past_due' | 'canceled';
  provider?: 'stripe' | 'razorpay' | 'paypal';
  currency?: string;
  countryCode?: string;
  currentPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  priceMonthly: number;
  seatsCount: number;
  workspacesLimit: number;
  accountsLimit: number;
}

export interface UsageMetrics {
  membersUsed: number;
  membersLimit: number;
  workspacesUsed: number;
  workspacesLimit: number;
  socialAccountsUsed: number;
  socialAccountsLimit: number;
  aiCreditsUsed: number;
  aiCreditsLimit: number;
  storageUsedMb: number;
  storageLimitMb: number;
}

export interface BillingInvoice {
  id: string;
  invoiceNumber: string;
  amount: number;
  currency: string;
  status: 'paid' | 'open' | 'void';
  pdfUrl?: string;
  issuedAt: string;
}

export interface CheckoutResult {
  sessionId: string;
  url?: string;
  gateway: 'stripe' | 'razorpay' | 'paypal';
  razorpayOrderId?: string;
  keyId?: string;
  amount?: number;
  currency?: string;
}

export const billingApi = {
  async getPlans(country: string = 'US', currency?: string): Promise<PlanCatalogResponse> {
    try {
      const query = new URLSearchParams({ country });
      if (currency) query.append('currency', currency);
      return await apiClient.get<PlanCatalogResponse>(`/api/v1/billing/plans?${query.toString()}`);
    } catch {
      return {
        country: 'US',
        currency: 'USD',
        currencySymbol: '$',
        tier: 'tier_1',
        recommendedGateway: 'stripe',
        discountPercentage: 0,
        plans: [
          {
            name: 'Starter (Free)',
            slug: 'free',
            priceMonthly: 0,
            priceYearly: 0,
            formattedMonthly: '$0',
            formattedYearly: '$0',
            currency: 'USD',
            currencySymbol: '$',
            features: ['1 Workspace', '3 Social Accounts', '500 AI Credits/mo', '1 GB Storage'],
            limits: { workspaces: 1, socialAccounts: 3, members: 2, aiCredits: 500, storageMb: 1024 },
          },
          {
            name: 'Professional',
            slug: 'pro',
            priceMonthly: 79,
            priceYearly: 790,
            formattedMonthly: '$79',
            formattedYearly: '$790',
            currency: 'USD',
            currencySymbol: '$',
            features: ['10 Workspaces', '25 Social Accounts', '5,000 AI Credits/mo', '10 GB Storage', 'Social Listening', 'Unified Inbox'],
            limits: { workspaces: 10, socialAccounts: 25, members: 10, aiCredits: 5000, storageMb: 10240 },
          },
          {
            name: 'Business',
            slug: 'business',
            priceMonthly: 199,
            priceYearly: 1990,
            formattedMonthly: '$199',
            formattedYearly: '$1,990',
            currency: 'USD',
            currencySymbol: '$',
            features: ['Unlimited Workspaces', '100 Social Accounts', '25,000 AI Credits/mo', '100 GB Storage', 'Custom BI Reports'],
            limits: { workspaces: 100, socialAccounts: 100, members: 50, aiCredits: 25000, storageMb: 102400 },
          },
        ],
      };
    }
  },

  async getSubscription(): Promise<SubscriptionInfo> {
    try {
      return await apiClient.get<SubscriptionInfo>('/api/v1/billing/subscription');
    } catch {
      return {
        planId: 'plan_pro',
        planName: 'Professional Plan',
        status: 'active',
        provider: 'stripe',
        currency: 'USD',
        countryCode: 'US',
        currentPeriodEnd: new Date(Date.now() + 1000 * 60 * 60 * 24 * 22).toISOString(),
        cancelAtPeriodEnd: false,
        priceMonthly: 79,
        seatsCount: 5,
        workspacesLimit: 10,
        accountsLimit: 25,
      };
    }
  },

  async getUsage(): Promise<UsageMetrics> {
    try {
      return await apiClient.get<UsageMetrics>('/api/v1/billing/usage');
    } catch {
      return {
        membersUsed: 4,
        membersLimit: 10,
        workspacesUsed: 3,
        workspacesLimit: 10,
        socialAccountsUsed: 6,
        socialAccountsLimit: 25,
        aiCreditsUsed: 1420,
        aiCreditsLimit: 5000,
        storageUsedMb: 820,
        storageLimitMb: 5000,
      };
    }
  },

  async getInvoices(): Promise<BillingInvoice[]> {
    try {
      return await apiClient.get<BillingInvoice[]>('/api/v1/billing/invoices');
    } catch {
      return [
        {
          id: 'inv-1',
          invoiceNumber: 'INV-2026-0801',
          amount: 79.0,
          currency: 'USD',
          status: 'paid',
          issuedAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 8).toISOString(),
        },
      ];
    }
  },

  async createCheckoutSession(params: {
    priceId?: string;
    planSlug?: string;
    gateway?: 'stripe' | 'razorpay' | 'paypal' | 'auto';
    currency?: string;
    countryCode?: string;
    billingInterval?: 'monthly' | 'yearly';
    successUrl?: string;
    cancelUrl?: string;
  }): Promise<CheckoutResult> {
    return apiClient.post<CheckoutResult>('/api/v1/billing/checkout', params);
  },

  async verifyRazorpayPayment(paymentData: {
    razorpay_payment_id: string;
    razorpay_order_id?: string;
    razorpay_subscription_id?: string;
    razorpay_signature: string;
    planSlug?: string;
  }): Promise<{ success: boolean; subscription: any }> {
    return apiClient.post<{ success: boolean; subscription: any }>(
      '/api/v1/billing/verify-razorpay',
      paymentData
    );
  },

  async createPortalSession(returnUrl?: string): Promise<{ url: string }> {
    return apiClient.post<{ url: string }>('/api/v1/billing/portal', {
      returnUrl,
    });
  },

  async cancelSubscription(): Promise<{ success: boolean; message: string }> {
    return apiClient.post<{ success: boolean; message: string }>('/api/v1/billing/cancel', {});
  },

  async resumeSubscription(): Promise<{ success: boolean; message: string }> {
    return apiClient.post<{ success: boolean; message: string }>('/api/v1/billing/resume', {});
  },
};
