/**
 * StripeBillingProvider — wraps Stripe REST API calls via fetch.
 * Implements IBillingProvider.
 * Never exposes the secret key in responses, logs, or error messages.
 */
import { createHmac } from 'crypto';
import {
  IBillingProvider,
  CheckoutSessionParams,
  CheckoutSessionResult,
  PortalSessionResult,
} from './billing-provider.interface';

/** Currencies Stripe charges in whole units (no minor unit). */
const STRIPE_ZERO_DECIMAL_CURRENCIES = new Set(['jpy', 'krw', 'vnd', 'clp', 'pyg', 'ugx', 'xaf', 'xof']);

export class StripeBillingProvider implements IBillingProvider {
  public readonly providerName = 'stripe' as const;
  private readonly secretKey: string;
  private readonly webhookSecret: string | undefined;
  private readonly apiBase = 'https://api.stripe.com/v1';

  constructor(secretKey: string, webhookSecret?: string) {
    this.secretKey = secretKey;
    this.webhookSecret = webhookSecret;
  }

  private get headers(): Record<string, string> {
    return {
      Authorization: `Bearer ${this.secretKey}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    };
  }

  private encode(params: Record<string, string | undefined>): string {
    return Object.entries(params)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v!)}`)
      .join('&');
  }

  private async stripeRequest<T>(
    method: 'GET' | 'POST',
    path: string,
    body?: Record<string, string | undefined>
  ): Promise<T> {
    const url = `${this.apiBase}${path}`;
    const init: RequestInit = {
      method,
      headers: this.headers,
    };
    if (body && method === 'POST') {
      init.body = this.encode(body);
    }

    const response = await fetch(url, init);
    const data = (await response.json()) as T & { error?: { message: string; code?: string } };

    if (!response.ok) {
      const msg = (data as { error?: { message: string } }).error?.message ?? 'Stripe API error';
      throw new Error(`STRIPE_ERROR: ${msg}`);
    }

    return data;
  }

  public async createCustomer(
    email: string,
    name: string,
    metadata: Record<string, string> = {}
  ): Promise<{ id: string }> {
    const metaParams: Record<string, string> = {};
    Object.entries(metadata).forEach(([k, v]) => {
      metaParams[`metadata[${k}]`] = v;
    });

    return this.stripeRequest<{ id: string }>('POST', '/customers', {
      email,
      name,
      ...metaParams,
    });
  }

  public async createCheckoutSession(
    params: CheckoutSessionParams | { customerId: string; priceId: string; successUrl: string; cancelUrl: string }
  ): Promise<CheckoutSessionResult> {
    const customerId = 'customerId' in params ? params.customerId : (params as any).customerId;
    const successUrl = params.successUrl;
    const cancelUrl = params.cancelUrl;
    const checkout = params as CheckoutSessionParams;

    const metadata = checkout.metadata || {};
    const metaParams: Record<string, string> = {};
    Object.entries(metadata).forEach(([key, value]) => {
      metaParams[`metadata[${key}]`] = value;
      // Subscription webhooks read metadata from the subscription, not the session.
      metaParams[`subscription_data[metadata][${key}]`] = value;
    });

    // Price the line item inline from our own catalog amount. This needs no Stripe
    // price IDs to be configured and can't be swapped for a cheaper price by a client.
    if (!checkout.amount || checkout.amount <= 0) {
      throw new Error('Stripe checkout requires a positive amount');
    }
    const currency = checkout.currency.toLowerCase();
    const unitAmount = STRIPE_ZERO_DECIMAL_CURRENCIES.has(currency)
      ? Math.round(checkout.amount)
      : Math.round(checkout.amount * 100);
    const lineItem: Record<string, string> = {
      'line_items[0][price_data][currency]': currency,
      'line_items[0][price_data][unit_amount]': String(unitAmount),
      'line_items[0][price_data][recurring][interval]': checkout.billingInterval === 'yearly' ? 'year' : 'month',
      'line_items[0][price_data][product_data][name]': `Voxera ${checkout.planSlug} plan`,
    };

    const result = await this.stripeRequest<{ id: string; url: string }>('POST', '/checkout/sessions', {
      customer: customerId,
      ...lineItem,
      'line_items[0][quantity]': '1',
      mode: 'subscription',
      success_url: successUrl,
      cancel_url: cancelUrl,
      allow_promotion_codes: 'true',
      ...metaParams,
    });

    return {
      sessionId: result.id,
      url: result.url,
      gateway: 'stripe',
    };
  }

  public async createPortalSession(
    customerId: string,
    returnUrl: string
  ): Promise<PortalSessionResult> {
    const result = await this.stripeRequest<{ url: string }>('POST', '/billing_portal/sessions', {
      customer: customerId,
      return_url: returnUrl,
    });
    return { url: result.url };
  }

  public async cancelSubscription(subscriptionId: string): Promise<void> {
    await this.stripeRequest('POST', `/subscriptions/${subscriptionId}`, {
      cancel_at_period_end: 'true',
    });
  }

  public async resumeSubscription(subscriptionId: string): Promise<void> {
    await this.stripeRequest('POST', `/subscriptions/${subscriptionId}`, {
      cancel_at_period_end: 'false',
    });
  }

  /**
   * Verify a Stripe webhook signature.
   * Throws on signature mismatch or stale timestamp, and returns parsed event payload.
   */
  public verifyWebhookSignature(
    rawBody: Buffer | string,
    signatureHeader: string,
    webhookSecret?: string
  ): { id: string; type: string; data: { object: Record<string, unknown> }; created: number } {
    const secret = webhookSecret ?? this.webhookSecret;
    if (!secret) {
      throw new Error('STRIPE_WEBHOOK_SECRET not configured');
    }

    const parts: Record<string, string> = {};
    signatureHeader.split(',').forEach((part) => {
      const [key, val] = part.split('=');
      if (key && val) parts[key] = val;
    });

    const timestamp = parts['t'];
    const sig = parts['v1'];

    if (!timestamp || !sig) {
      throw new Error('STRIPE_WEBHOOK_INVALID: malformed signature header');
    }

    // Reject stale webhooks (5 min tolerance)
    const ts = parseInt(timestamp, 10);
    if (Date.now() / 1000 - ts > 300) {
      throw new Error('STRIPE_WEBHOOK_INVALID: timestamp too old');
    }

    const bodyStr = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
    const payload = `${timestamp}.${bodyStr}`;
    const expected = createHmac('sha256', secret).update(payload).digest('hex');

    if (!timingSafeEqual(expected, sig)) {
      throw new Error('STRIPE_WEBHOOK_INVALID: signature mismatch');
    }

    return JSON.parse(bodyStr);
  }

  public verifyAndParseWebhook(
    rawBody: Buffer | string,
    signatureHeader: string,
    webhookSecret?: string
  ): { id: string; type: string; data: { object: Record<string, unknown> }; created: number } {
    return this.verifyWebhookSignature(rawBody, signatureHeader, webhookSecret);
  }

  public parseWebhookPayload(rawBody: Buffer | string): {
    id: string;
    type: string;
    data: { object: Record<string, unknown> };
    created: number;
  } {
    const bodyStr = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
    return JSON.parse(bodyStr);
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

/** Factory — returns null when Stripe is not configured (no key). */
export function createStripeBillingProvider(
  secretKey?: string,
  webhookSecret?: string
): StripeBillingProvider | null {
  if (!secretKey) return null;
  return new StripeBillingProvider(secretKey, webhookSecret);
}
