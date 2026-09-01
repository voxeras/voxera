export interface CheckoutSessionParams {
  customerId: string;
  planSlug: string;
  priceId?: string;
  amount?: number;
  currency: string;
  countryCode: string;
  billingInterval: 'monthly' | 'yearly';
  organizationId: string;
  organizationName?: string;
  userEmail?: string;
  successUrl: string;
  cancelUrl: string;
  metadata?: Record<string, string>;
}

export interface CheckoutSessionResult {
  sessionId: string;
  url?: string;
  gateway: 'stripe' | 'razorpay' | 'paypal';
  // Razorpay specific client options
  razorpayOrderId?: string;
  razorpaySubscriptionId?: string;
  keyId?: string;
  amount?: number;
  currency?: string;
}

export interface PortalSessionResult {
  url: string;
}

export interface WebhookEventPayload {
  eventType: string;
  organizationId?: string;
  customerId?: string;
  subscriptionId?: string;
  planSlug?: string;
  status?: string;
  amountPaid?: number;
  currency?: string;
  rawEvent?: any;
}

export interface IBillingProvider {
  readonly providerName: 'stripe' | 'razorpay' | 'paypal';

  createCustomer(
    email: string,
    name: string,
    metadata?: Record<string, string>
  ): Promise<{ id: string }>;

  createCheckoutSession(
    params:
      | CheckoutSessionParams
      | { customerId: string; priceId: string; successUrl: string; cancelUrl: string }
  ): Promise<CheckoutSessionResult>;

  createPortalSession?(
    customerId: string,
    returnUrl: string
  ): Promise<PortalSessionResult>;

  cancelSubscription(subscriptionId: string): Promise<void>;

  resumeSubscription(subscriptionId: string): Promise<void>;

  verifyWebhookSignature(
    payload: string | Buffer,
    signature: string,
    secret?: string
  ): boolean | any;
}
