import { createHmac } from 'crypto';
import {
  IBillingProvider,
  CheckoutSessionParams,
  CheckoutSessionResult,
  PortalSessionResult,
} from './billing-provider.interface';

export class RazorpayBillingProvider implements IBillingProvider {
  public readonly providerName = 'razorpay' as const;
  private readonly keyId: string;
  private readonly keySecret: string;
  private readonly webhookSecret: string | undefined;
  private readonly apiBase = 'https://api.razorpay.com/v1';

  constructor(keyId: string, keySecret: string, webhookSecret?: string) {
    this.keyId = keyId;
    this.keySecret = keySecret;
    this.webhookSecret = webhookSecret;
  }

  private get authHeader(): string {
    const creds = `${this.keyId}:${this.keySecret}`;
    return `Basic ${Buffer.from(creds).toString('base64')}`;
  }

  private async razorpayRequest<T>(
    method: 'GET' | 'POST' | 'PATCH',
    path: string,
    body?: any
  ): Promise<T> {
    const url = `${this.apiBase}${path}`;
    const init: RequestInit = {
      method,
      headers: {
        Authorization: this.authHeader,
        'Content-Type': 'application/json',
      },
    };

    if (body && (method === 'POST' || method === 'PATCH')) {
      init.body = JSON.stringify(body);
    }

    const response = await fetch(url, init);
    const data = (await response.json()) as any;

    if (!response.ok) {
      const msg = data.error?.description || data.error?.message || 'Razorpay API error';
      throw new Error(`RAZORPAY_ERROR: ${msg}`);
    }

    return data as T;
  }

  public async createCustomer(
    email: string,
    name: string,
    metadata: Record<string, string> = {}
  ): Promise<{ id: string }> {
    const customer = await this.razorpayRequest<{ id: string }>('POST', '/customers', {
      name,
      email,
      notes: metadata,
    });
    return { id: customer.id };
  }

  /** A one-time order (used for add-ons, charged for the rest of the current period). */
  public async createOrder(params: { amount: number; currency: string; receipt: string; notes: Record<string, string> }): Promise<{
    id: string;
    amount: number;
    currency: string;
  }> {
    return this.razorpayRequest('POST', '/orders', {
      amount: Math.round(params.amount * 100),
      currency: params.currency.toUpperCase(),
      receipt: params.receipt.slice(0, 40),
      notes: params.notes,
    });
  }

  /** Public key id for the browser checkout. */
  public get publicKeyId() {
    return this.keyId;
  }

  /** Reads an order back from Razorpay; its notes are the trusted record of what was bought. */
  public async fetchOrder(orderId: string): Promise<{
    id: string;
    amount: number;
    amount_paid: number;
    currency: string;
    status: string;
    notes: Record<string, string>;
  }> {
    return this.razorpayRequest('GET', `/orders/${encodeURIComponent(orderId)}`);
  }

  public async createCheckoutSession(
    params: CheckoutSessionParams
  ): Promise<CheckoutSessionResult> {
    if (!params.amount || params.amount <= 0) {
      throw new Error('Razorpay checkout requires a positive amount');
    }
    // Razorpay amount is in the smallest currency sub-unit (paise, cents).
    const amountInSmallestUnit = Math.round(params.amount * 100);

    // Create a Razorpay Order for instant UPI / NetBanking checkout
    const order = await this.razorpayRequest<{ id: string; amount: number; currency: string }>(
      'POST',
      '/orders',
      {
        amount: amountInSmallestUnit,
        currency: params.currency.toUpperCase(),
        receipt: `rcpt_${params.organizationId.slice(0, 10)}_${Date.now()}`,
        notes: {
          organizationId: params.organizationId,
          planSlug: params.planSlug,
          billingInterval: params.billingInterval,
          customerId: params.customerId,
          ...params.metadata,
        },
      }
    );

    return {
      sessionId: order.id,
      razorpayOrderId: order.id,
      keyId: this.keyId,
      amount: order.amount,
      currency: order.currency,
      gateway: 'razorpay',
    };
  }

  public async createPortalSession(
    _customerId: string,
    returnUrl: string
  ): Promise<PortalSessionResult> {
    // Razorpay customer portal link or fallback to app settings
    return { url: returnUrl };
  }

  public async cancelSubscription(subscriptionId: string): Promise<void> {
    await this.razorpayRequest('POST', `/subscriptions/${subscriptionId}/cancel`, {
      cancel_at_cycle_end: 1,
    });
  }

  public async resumeSubscription(_subscriptionId: string): Promise<void> {
    // Razorpay subscriptions can be resumed or reactivated via plan update
  }

  public verifyWebhookSignature(payload: string | Buffer, signature: string): boolean {
    const secret = this.webhookSecret;
    if (!secret) return false;

    try {
      const bodyStr = typeof payload === 'string' ? payload : payload.toString('utf8');
      const expected = createHmac('sha256', secret).update(bodyStr).digest('hex');
      return timingSafeEqual(expected, signature);
    } catch {
      return false;
    }
  }

  public verifyPaymentSignature(params: {
    razorpay_order_id: string;
    razorpay_payment_id: string;
    razorpay_signature: string;
  }): boolean {
    try {
      const text = `${params.razorpay_order_id}|${params.razorpay_payment_id}`;
      const expected = createHmac('sha256', this.keySecret).update(text).digest('hex');
      return timingSafeEqual(expected, params.razorpay_signature);
    } catch {
      return false;
    }
  }
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/** Factory — returns null when Razorpay credentials are not configured. */
export function createRazorpayBillingProvider(
  keyId?: string,
  keySecret?: string,
  webhookSecret?: string
): RazorpayBillingProvider | null {
  if (!keyId || !keySecret) return null;
  return new RazorpayBillingProvider(keyId, keySecret, webhookSecret);
}
