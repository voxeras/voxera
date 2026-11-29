import { SUPPORTED_CURRENCIES, COUNTRY_CONFIG, PLAN_SLUGS, type PlanFeature, type PlanSlug } from './geo-pricing';

/**
 * Paid extras an organization can add to its plan. Each one unlocks features and/or raises a
 * vendor allowance (on top of the plan's own), and is billed monthly alongside the plan.
 * Prices are list prices; regional prices follow the same PPP rules as the plans.
 */
export type AddonSlug = 'listening_plus' | 'creator_discovery' | 'yelp_reviews';

export interface AddonDefinition {
  slug: AddonSlug;
  name: string;
  description: string;
  priceMonthlyUsd: number;
  /** Explicit price point for India (like the plans), instead of the PPP formula. */
  priceMonthlyInr: number;
  /** Cheapest plan the add-on can be bought on. */
  minimumPlan: PlanSlug;
  /** Plan features the add-on switches on. */
  features: PlanFeature[];
  /** Extra monthly allowance per vendor and allowance key (see VENDOR_ALLOWANCES). */
  allowanceBonus: Record<string, Record<string, number>>;
}

export const ADDON_CATALOG: AddonDefinition[] = [
  {
    slug: 'listening_plus',
    name: 'Listening Plus',
    description: '150,000 more news, blog and forum mentions and 10,000 more X posts read a month for your listening streams.',
    priceMonthlyUsd: 199,
    priceMonthlyInr: 7999,
    minimumPlan: 'pro',
    features: ['listening'],
    allowanceBonus: { data_partner: { results: 150_000, calls: 20_000 }, x: { reads: 10_000 } },
  },
  {
    slug: 'creator_discovery',
    name: 'Creator discovery',
    description: 'Search Instagram, TikTok and YouTube creators and check their audience: 300 searches and 100 audience reports a month.',
    priceMonthlyUsd: 149,
    priceMonthlyInr: 5999,
    minimumPlan: 'pro',
    features: ['influencers'],
    allowanceBonus: { modash: { searches: 300, reports: 100 } },
  },
  {
    slug: 'yelp_reviews',
    name: 'Yelp reviews',
    description: 'Bring Yelp reviews for your locations into Reviews, with alerts and reports.',
    priceMonthlyUsd: 29,
    priceMonthlyInr: 999,
    minimumPlan: 'business',
    features: [],
    allowanceBonus: { yelp: { calls: 1_500 } },
  },
];

export const ADDON_SLUGS = ADDON_CATALOG.map((a) => a.slug);

export function addonDefinition(slug: string | null | undefined): AddonDefinition | null {
  return ADDON_CATALOG.find((a) => a.slug === slug) || null;
}

export function planAllowsAddon(plan: PlanSlug, addon: AddonDefinition) {
  return PLAN_SLUGS.indexOf(plan) >= PLAN_SLUGS.indexOf(addon.minimumPlan);
}

/** Monthly (and yearly = 10 months) price of an add-on in the buyer's country and currency. */
export function addonPrice(addon: AddonDefinition, countryCode = 'US', currencyOverride?: string) {
  const country = COUNTRY_CONFIG[(countryCode || 'US').toUpperCase()] || COUNTRY_CONFIG.US;
  const currency = (currencyOverride || country.currency).toUpperCase();
  const info = SUPPORTED_CURRENCIES[currency] || SUPPORTED_CURRENCIES.USD;
  let monthly: number;
  if (info.code === 'INR') monthly = addon.priceMonthlyInr;
  else {
    const raw = addon.priceMonthlyUsd * country.pppDiscountFactor * info.exchangeRateToUsd;
    monthly = info.decimals === 0 ? Math.round(raw) : Math.round(raw * 100) / 100;
  }
  const yearly = info.decimals === 0 ? monthly * 10 : Math.round(monthly * 10 * 100) / 100;
  return { currency: info.code, symbol: info.symbol, monthly, yearly };
}

/** Plan features plus whatever the active add-ons switch on. */
export function featuresWithAddons(planFeatures: PlanFeature[], addons: string[]): PlanFeature[] {
  const out = new Set(planFeatures);
  for (const slug of addons) addonDefinition(slug)?.features.forEach((f) => out.add(f));
  return [...out];
}

/** Extra allowance the active add-ons give for one vendor allowance key. */
export function addonAllowanceBonus(vendorId: string, allowanceKey: string, addons: string[]): number {
  return addons.reduce((n, slug) => n + (addonDefinition(slug)?.allowanceBonus[vendorId]?.[allowanceKey] || 0), 0);
}
