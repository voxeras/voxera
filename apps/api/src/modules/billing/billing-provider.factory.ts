import { config } from '../../config/index';
import { IBillingProvider } from './billing-provider.interface';
import { createStripeBillingProvider, StripeBillingProvider } from './stripe.provider';
import { createRazorpayBillingProvider, RazorpayBillingProvider } from './razorpay.provider';

export class BillingProviderFactory {
  private static stripeProvider: StripeBillingProvider | null = null;
  private static razorpayProvider: RazorpayBillingProvider | null = null;

  public static getStripeProvider(): StripeBillingProvider | null {
    if (!this.stripeProvider && config.stripe.secretKey) {
      this.stripeProvider = createStripeBillingProvider(
        config.stripe.secretKey,
        config.stripe.webhookSecret
      );
    }
    return this.stripeProvider;
  }

  public static getRazorpayProvider(): RazorpayBillingProvider | null {
    if (!this.razorpayProvider && config.razorpay.keyId && config.razorpay.keySecret) {
      this.razorpayProvider = createRazorpayBillingProvider(
        config.razorpay.keyId,
        config.razorpay.keySecret,
        config.razorpay.webhookSecret
      );
    }
    return this.razorpayProvider;
  }

  /**
   * Resolves the optimal or explicitly requested payment provider.
   */
  public static resolveProvider(params: {
    gateway?: 'stripe' | 'razorpay' | 'paypal' | 'auto';
    currency?: string;
    countryCode?: string;
  }): { provider: IBillingProvider | null; resolvedGateway: 'stripe' | 'razorpay' | 'paypal' } {
    const requested = params.gateway || 'auto';
    const currency = (params.currency || 'USD').toUpperCase();
    const country = (params.countryCode || 'US').toUpperCase();

    // 1. Explicit Razorpay or India auto-selection
    if (
      requested === 'razorpay' ||
      (requested === 'auto' && (country === 'IN' || currency === 'INR'))
    ) {
      const razorpay = this.getRazorpayProvider();
      if (razorpay) {
        return { provider: razorpay, resolvedGateway: 'razorpay' };
      }
    }

    // 2. Stripe fallback / global default
    const stripe = this.getStripeProvider();
    if (stripe) {
      return { provider: stripe, resolvedGateway: 'stripe' };
    }

    // In dev / test when neither is configured, determine which mock gateway to report
    const fallbackGateway =
      requested === 'razorpay' || (requested === 'auto' && (country === 'IN' || currency === 'INR'))
        ? 'razorpay'
        : 'stripe';

    return { provider: null, resolvedGateway: fallbackGateway };
  }
}
