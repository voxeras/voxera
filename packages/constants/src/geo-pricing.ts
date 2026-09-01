export type PricingTier = 'tier_1' | 'tier_2' | 'tier_3';

export interface CurrencyConfig {
  code: string;
  symbol: string;
  name: string;
  exchangeRateToUsd: number; // 1 USD = X Currency
  decimals: number;
}

export interface PlanPricing {
  slug: string;
  name: string;
  priceMonthly: number;
  priceYearly: number;
  formattedMonthly: string;
  formattedYearly: string;
  currency: string;
  currencySymbol: string;
  discountPercentage?: number;
  recommendedGateway: 'stripe' | 'razorpay' | 'paypal';
  features: string[];
  limits: {
    workspaces: number;
    socialAccounts: number;
    members: number;
    aiCredits: number;
    storageMb: number;
  };
}

export const SUPPORTED_CURRENCIES: Record<string, CurrencyConfig> = {
  USD: { code: 'USD', symbol: '$', name: 'US Dollar', exchangeRateToUsd: 1.0, decimals: 2 },
  EUR: { code: 'EUR', symbol: '€', name: 'Euro', exchangeRateToUsd: 0.92, decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', name: 'British Pound', exchangeRateToUsd: 0.79, decimals: 2 },
  INR: { code: 'INR', symbol: '₹', name: 'Indian Rupee', exchangeRateToUsd: 83.5, decimals: 0 },
  AUD: { code: 'AUD', symbol: 'A$', name: 'Australian Dollar', exchangeRateToUsd: 1.52, decimals: 2 },
  CAD: { code: 'CAD', symbol: 'C$', name: 'Canadian Dollar', exchangeRateToUsd: 1.36, decimals: 2 },
  BRL: { code: 'BRL', symbol: 'R$', name: 'Brazilian Real', exchangeRateToUsd: 5.4, decimals: 2 },
  SGD: { code: 'SGD', symbol: 'S$', name: 'Singapore Dollar', exchangeRateToUsd: 1.35, decimals: 2 },
  AED: { code: 'AED', symbol: 'AED ', name: 'UAE Dirham', exchangeRateToUsd: 3.67, decimals: 2 },
};

// Base plans in USD (Tier 1 baseline)
export const BASE_PLANS_USD = [
  {
    slug: 'free',
    name: 'Starter (Free)',
    priceMonthly: 0,
    priceYearly: 0,
    features: ['1 Workspace', '3 Social Accounts', '500 AI Credits/mo', '1 GB Storage'],
    limits: { workspaces: 1, socialAccounts: 3, members: 2, aiCredits: 500, storageMb: 1024 },
  },
  {
    slug: 'pro',
    name: 'Professional',
    priceMonthly: 79,
    priceYearly: 790,
    features: ['10 Workspaces', '25 Social Accounts', '5,000 AI Credits/mo', '10 GB Storage', 'Social Listening', 'Unified Inbox'],
    limits: { workspaces: 10, socialAccounts: 25, members: 10, aiCredits: 5000, storageMb: 10240 },
  },
  {
    slug: 'business',
    name: 'Business',
    priceMonthly: 199,
    priceYearly: 1990,
    features: ['Unlimited Workspaces', '100 Social Accounts', '25,000 AI Credits/mo', '100 GB Storage', 'Custom BI Reports', 'Dedicated Support'],
    limits: { workspaces: 100, socialAccounts: 100, members: 50, aiCredits: 25000, storageMb: 102400 },
  },
  {
    slug: 'enterprise',
    name: 'Enterprise',
    priceMonthly: 499,
    priceYearly: 4990,
    features: ['Custom Limits', 'SLA', 'Dedicated Customer Success', 'Custom Integrations', 'Audit Logs Export', 'SCIM 2.0 & SAML SSO'],
    limits: { workspaces: 1000, socialAccounts: 500, members: 500, aiCredits: 100000, storageMb: 1048576 },
  },
];

// Country to Tier & Local Currency mapping
export const COUNTRY_CONFIG: Record<string, { tier: PricingTier; currency: string; defaultGateway: 'stripe' | 'razorpay' | 'paypal'; pppDiscountFactor: number }> = {
  // Tier 1: Global baseline (100% price)
  US: { tier: 'tier_1', currency: 'USD', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  CA: { tier: 'tier_1', currency: 'CAD', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  GB: { tier: 'tier_1', currency: 'GBP', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  DE: { tier: 'tier_1', currency: 'EUR', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  FR: { tier: 'tier_1', currency: 'EUR', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  NL: { tier: 'tier_1', currency: 'EUR', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  AU: { tier: 'tier_1', currency: 'AUD', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  SG: { tier: 'tier_1', currency: 'SGD', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },
  AE: { tier: 'tier_1', currency: 'AED', defaultGateway: 'stripe', pppDiscountFactor: 1.0 },

  // Tier 2: India (PPP ~50-60% localized discount with Razorpay UPI)
  IN: { tier: 'tier_2', currency: 'INR', defaultGateway: 'razorpay', pppDiscountFactor: 0.45 },

  // Tier 3: Emerging Markets (PPP ~40-50% discount)
  BR: { tier: 'tier_3', currency: 'BRL', defaultGateway: 'stripe', pppDiscountFactor: 0.55 },
  MX: { tier: 'tier_3', currency: 'USD', defaultGateway: 'stripe', pppDiscountFactor: 0.6 },
  ID: { tier: 'tier_3', currency: 'USD', defaultGateway: 'stripe', pppDiscountFactor: 0.5 },
  PH: { tier: 'tier_3', currency: 'USD', defaultGateway: 'stripe', pppDiscountFactor: 0.5 },
  VN: { tier: 'tier_3', currency: 'USD', defaultGateway: 'stripe', pppDiscountFactor: 0.5 },
  ZA: { tier: 'tier_3', currency: 'USD', defaultGateway: 'stripe', pppDiscountFactor: 0.6 },
};

/**
 * Resolves localized PPP plan catalog for a specific country and currency.
 */
export function getPppPricingForCountry(
  countryCode: string = 'US',
  currencyOverride?: string
): {
  country: string;
  currency: string;
  currencySymbol: string;
  tier: PricingTier;
  recommendedGateway: 'stripe' | 'razorpay' | 'paypal';
  discountPercentage: number;
  plans: PlanPricing[];
} {
  const normalizedCountry = (countryCode || 'US').toUpperCase();
  const config = COUNTRY_CONFIG[normalizedCountry] || COUNTRY_CONFIG['US'];
  const currencyCode = (currencyOverride || config.currency).toUpperCase();
  const currencyInfo = SUPPORTED_CURRENCIES[currencyCode] || SUPPORTED_CURRENCIES['USD'];

  const discountPercentage = Math.round((1 - config.pppDiscountFactor) * 100);

  const plans: PlanPricing[] = BASE_PLANS_USD.map((plan) => {
    if (plan.priceMonthly === 0) {
      return {
        ...plan,
        formattedMonthly: `${currencyInfo.symbol}0`,
        formattedYearly: `${currencyInfo.symbol}0`,
        currency: currencyCode,
        currencySymbol: currencyInfo.symbol,
        recommendedGateway: config.defaultGateway,
      };
    }

    // Calculate PPP price
    let localPriceMonthly: number;
    let localPriceYearly: number;

    if (currencyCode === 'INR') {
      // Special explicit psychological pricing points for India
      if (plan.slug === 'pro') {
        localPriceMonthly = 3999;
        localPriceYearly = 39990;
      } else if (plan.slug === 'business') {
        localPriceMonthly = 9999;
        localPriceYearly = 99990;
      } else if (plan.slug === 'enterprise') {
        localPriceMonthly = 24999;
        localPriceYearly = 249990;
      } else {
        localPriceMonthly = 1499;
        localPriceYearly = 14990;
      }
    } else {
      const rawPrice = plan.priceMonthly * config.pppDiscountFactor * currencyInfo.exchangeRateToUsd;
      localPriceMonthly = currencyInfo.decimals === 0 ? Math.round(rawPrice) : Math.round(rawPrice * 100) / 100;
      localPriceYearly = currencyInfo.decimals === 0 ? Math.round(localPriceMonthly * 10) : Math.round(localPriceMonthly * 10 * 100) / 100;
    }

    const formattedMonthly = `${currencyInfo.symbol}${localPriceMonthly.toLocaleString()}`;
    const formattedYearly = `${currencyInfo.symbol}${localPriceYearly.toLocaleString()}`;

    return {
      slug: plan.slug,
      name: plan.name,
      priceMonthly: localPriceMonthly,
      priceYearly: localPriceYearly,
      formattedMonthly,
      formattedYearly,
      currency: currencyCode,
      currencySymbol: currencyInfo.symbol,
      discountPercentage: discountPercentage > 0 ? discountPercentage : undefined,
      recommendedGateway: config.defaultGateway,
      features: plan.features,
      limits: plan.limits,
    };
  });

  return {
    country: normalizedCountry,
    currency: currencyCode,
    currencySymbol: currencyInfo.symbol,
    tier: config.tier,
    recommendedGateway: config.defaultGateway,
    discountPercentage,
    plans,
  };
}
