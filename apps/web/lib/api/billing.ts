import type { PlanFeature, PlanSlug } from '@voxera/constants';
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

export interface OrganizationEntitlements {
  planSlug: PlanSlug;
  planName: string;
  status: string;
  features: PlanFeature[];
  addons?: string[];
  limits: { workspaces: number; socialAccounts: number; members: number; aiCredits: number; storageMb: number };
}

export interface BillingAddon {
  slug: string;
  name: string;
  description: string;
  unlocks: string[];
  price: { currency: string; symbol: string; monthly: number; yearly: number };
  minimumPlan: PlanSlug;
  available: boolean;
  active: boolean;
  cancelAtPeriodEnd: boolean;
  paidThrough: string | null;
}

export type AddonPurchase =
  | { status: 'active'; gateway: string }
  | { status: 'pending_payment'; gateway: 'razorpay'; razorpayOrderId: string; keyId: string; amount: number; currency: string; name: string };

export const billingApi = {
  async getPlans(country: string = 'US', currency?: string): Promise<PlanCatalogResponse> {
    const query = new URLSearchParams({ country });
    if (currency) query.append('currency', currency);
    return apiClient.get<PlanCatalogResponse>(`/api/v1/billing/plans?${query.toString()}`);
  },

  /** What the active organization's plan includes. Readable by every member. */
  async getEntitlements(): Promise<OrganizationEntitlements> {
    return apiClient.get<OrganizationEntitlements>('/api/v1/billing/entitlements');
  },

  async getSubscription(): Promise<SubscriptionInfo> {
    return apiClient.get<SubscriptionInfo>('/api/v1/billing/subscription');
  },

  async getUsage(): Promise<UsageMetrics> {
    return apiClient.get<UsageMetrics>('/api/v1/billing/usage');
  },

  async getInvoices(): Promise<BillingInvoice[]> {
    return apiClient.get<BillingInvoice[]>('/api/v1/billing/invoices');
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

  addons: () => apiClient.get<{ plan: PlanSlug; provider: string | null; addons: BillingAddon[] }>('/api/v1/billing/addons'),
  buyAddon: (slug: string) => apiClient.post<AddonPurchase>(`/api/v1/billing/addons/${encodeURIComponent(slug)}`, {}),
  confirmAddonRazorpay: (payment: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) =>
    apiClient.post<{ status: 'active' }>('/api/v1/billing/addons/verify-razorpay', payment),
  cancelAddon: (slug: string) => apiClient.delete<{ canceled: boolean; until: string | null }>(`/api/v1/billing/addons/${encodeURIComponent(slug)}`),
};
