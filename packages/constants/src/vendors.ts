import type { PlanSlug } from './geo-pricing';
import { addonAllowanceBonus } from './addons';

/**
 * Every outside vendor Voxera pays or depends on. The API meters calls against these
 * entries; the admin console switches them on and off, schedules them, holds their keys,
 * tracks their bills and scores whether they are worth the money.
 */
export type VendorCategory = 'listening' | 'creator_data' | 'social_api' | 'reviews' | 'push' | 'translation' | 'compliance' | 'security';

export interface VendorDefinition {
  id: string;
  name: string;
  category: VendorCategory;
  /** Called by the app (metered, can fail over). False for contract-only vendors such as auditors. */
  integrated: boolean;
  /** Built into the product yet. Planned vendors show "not integrated yet". */
  available: boolean;
  /** On until an admin saves settings. False for vendors that need a contract and key first. */
  defaultOn: boolean;
  /** Costs money per use; switching it on needs a second person's approval. */
  paid: boolean;
  /** Billable units and their list price in USD (admins can override per vendor). */
  unitCostsUsd: Record<string, number>;
  /** Key fields an admin can store; the env vars still work as a fallback. */
  keyFields: Array<{ field: string; label: string; env: string }>;
  /** Outcome events that show the vendor is useful, and how many of them per dollar is "good". */
  outcomes: Array<{ name: string; label: string; targetPerUsd: number }>;
  /** Output quality: an outcome counted against units, where lower is better (e.g. irrelevant results). */
  qualityPenalty?: { outcome: string; perUnit: string; label: string };
  docsUrl: string;
}

export const VENDOR_CATALOG: VendorDefinition[] = [
  {
    id: 'x',
    name: 'X API',
    category: 'social_api',
    integrated: true,
    available: true,
    defaultOn: true,
    paid: true,
    unitCostsUsd: { post: 0.015, post_with_link: 0.2, read: 0.005 },
    keyFields: [{ field: 'bearerToken', label: 'App bearer token (usage reports only)', env: 'X_BEARER_TOKEN' }],
    outcomes: [{ name: 'post_published', label: 'X posts published', targetPerUsd: 5 }],
    docsUrl: 'https://docs.x.com/x-api',
  },
  {
    id: 'data_partner',
    name: 'Listening data partner (generic)',
    category: 'listening',
    integrated: true,
    available: true,
    defaultOn: true,
    paid: true,
    unitCostsUsd: { call: 0.001, result: 0.0005 },
    keyFields: [
      { field: 'url', label: 'Endpoint URL', env: 'DATA_PARTNER_URL' },
      { field: 'key', label: 'API key', env: 'DATA_PARTNER_KEY' },
    ],
    outcomes: [{ name: 'mention_used', label: 'Mentions acted on', targetPerUsd: 20 }],
    qualityPenalty: { outcome: 'mention_irrelevant', perUnit: 'result', label: 'Marked not relevant' },
    docsUrl: '',
  },
  {
    id: 'webz',
    name: 'Webz.io',
    category: 'listening',
    integrated: true,
    available: true,
    defaultOn: false,
    paid: true,
    unitCostsUsd: { call: 0.001, result: 0.0005 },
    keyFields: [{ field: 'token', label: 'API token', env: 'WEBZ_API_TOKEN' }],
    outcomes: [{ name: 'mention_used', label: 'Mentions acted on', targetPerUsd: 20 }],
    qualityPenalty: { outcome: 'mention_irrelevant', perUnit: 'result', label: 'Marked not relevant' },
    docsUrl: 'https://docs.webz.io',
  },
  {
    id: 'newsapiai',
    name: 'NewsAPI.ai',
    category: 'listening',
    integrated: true,
    available: true,
    defaultOn: false,
    paid: true,
    unitCostsUsd: { search: 0.018 },
    keyFields: [{ field: 'apiKey', label: 'API key', env: 'NEWSAPIAI_KEY' }],
    outcomes: [{ name: 'mention_used', label: 'Mentions acted on', targetPerUsd: 20 }],
    qualityPenalty: { outcome: 'mention_irrelevant', perUnit: 'search', label: 'Marked not relevant' },
    docsUrl: 'https://newsapi.ai/documentation',
  },
  {
    id: 'modash',
    name: 'Modash',
    category: 'creator_data',
    integrated: true,
    available: true,
    defaultOn: false,
    paid: true,
    // Discovery API: ~$0.45 per credit. A search uses 0.01 credit per result; an audience report 1 credit.
    unitCostsUsd: { search: 0, search_result: 0.0045, report: 0.45 },
    keyFields: [{ field: 'apiKey', label: 'API key', env: 'MODASH_API_KEY' }],
    outcomes: [{ name: 'creator_added', label: 'Creators added to lists', targetPerUsd: 0.5 }],
    docsUrl: 'https://docs.modash.io',
  },
  {
    id: 'trustpilot',
    name: 'Trustpilot',
    category: 'reviews',
    integrated: true,
    available: true,
    defaultOn: true,
    paid: false,
    unitCostsUsd: { call: 0 },
    keyFields: [
      { field: 'apiKey', label: 'API key', env: 'TRUSTPILOT_API_KEY' },
      { field: 'apiSecret', label: 'API secret', env: 'TRUSTPILOT_API_SECRET' },
    ],
    outcomes: [{ name: 'reply_sent', label: 'Replies sent', targetPerUsd: 0 }],
    docsUrl: 'https://developers.trustpilot.com',
  },
  {
    id: 'yelp',
    name: 'Yelp Fusion',
    category: 'reviews',
    integrated: true,
    available: true,
    defaultOn: true,
    paid: true,
    unitCostsUsd: { call: 0.0099 },
    keyFields: [{ field: 'apiKey', label: 'API key', env: 'YELP_API_KEY' }],
    outcomes: [{ name: 'review_synced', label: 'Reviews synced', targetPerUsd: 50 }],
    docsUrl: 'https://docs.developer.yelp.com',
  },
  {
    id: 'firebase',
    name: 'Firebase Cloud Messaging',
    category: 'push',
    integrated: true,
    available: true,
    defaultOn: true,
    paid: false,
    unitCostsUsd: { push: 0 },
    keyFields: [{ field: 'serviceAccountJson', label: 'Service account JSON', env: 'FIREBASE_SERVICE_ACCOUNT_JSON' }],
    outcomes: [{ name: 'push_delivered', label: 'Pushes delivered', targetPerUsd: 0 }],
    docsUrl: 'https://firebase.google.com/docs/cloud-messaging',
  },
  {
    id: 'crowdin',
    name: 'Crowdin + translation agency',
    category: 'translation',
    integrated: false,
    available: false,
    defaultOn: false,
    paid: true,
    unitCostsUsd: {},
    keyFields: [],
    outcomes: [],
    docsUrl: 'https://support.crowdin.com',
  },
  {
    id: 'sprinto',
    name: 'SOC 2 platform and auditor',
    category: 'compliance',
    integrated: false,
    available: false,
    defaultOn: false,
    paid: true,
    unitCostsUsd: {},
    keyFields: [],
    outcomes: [],
    docsUrl: '',
  },
  {
    id: 'pentest',
    name: 'Penetration test firm',
    category: 'security',
    integrated: false,
    available: false,
    defaultOn: false,
    paid: true,
    unitCostsUsd: {},
    keyFields: [],
    outcomes: [],
    docsUrl: '',
  },
];

export const VENDOR_CATEGORY_LABELS: Record<VendorCategory, string> = {
  listening: 'Listening data',
  creator_data: 'Influencer data',
  social_api: 'Network API',
  reviews: 'Review sites',
  push: 'Push notifications',
  translation: 'Translation',
  compliance: 'Compliance',
  security: 'Security testing',
};

export function vendorDefinition(id: string) {
  return VENDOR_CATALOG.find((v) => v.id === id) || null;
}

/**
 * Monthly allowance per organization, by plan. `allowanceUnit` lets several billable units
 * share one allowance (an X post with a link counts as a post). Null means no cap.
 */
export const VENDOR_ALLOWANCES: Record<string, { units: Record<string, string>; plans: Record<PlanSlug, Record<string, number | null>> }> = {
  x: {
    units: { post: 'posts', post_with_link: 'posts', read: 'reads' },
    plans: {
      // Fair-use caps (competitors sell "unlimited" posting): X bills per use, so the caps keep
      // each plan's X cost well under its price. See docs/roadmap/pricing-benchmark.md.
      free: { posts: 30, reads: 0 },
      pro: { posts: 500, reads: 2000 },
      business: { posts: 2000, reads: 10000 },
      enterprise: { posts: 10000, reads: 50000 },
    },
  },
  data_partner: {
    units: { result: 'results', call: 'calls' },
    plans: {
      free: { results: 0, calls: 0 },
      pro: { results: 10000, calls: 3000 },
      business: { results: 50000, calls: 15000 },
      enterprise: { results: 250000, calls: null },
    },
  },
  modash: {
    units: { search: 'searches', report: 'reports' },
    plans: {
      free: { searches: 0, reports: 0 },
      pro: { searches: 0, reports: 0 },
      business: { searches: 50, reports: 20 },
      enterprise: { searches: 300, reports: 100 },
    },
  },
  yelp: {
    units: { call: 'calls' },
    // Yelp is sold only as the "Yelp reviews" add-on, which carries the allowance.
    plans: { free: { calls: 0 }, pro: { calls: 0 }, business: { calls: 0 }, enterprise: { calls: 0 } },
  },
};

/**
 * Which allowance a billable unit draws from, and its monthly limit for this plan plus any
 * add-ons (null = not capped), or null when the unit isn't capped at all.
 */
export function allowanceFor(vendorId: string, unit: string, plan: PlanSlug, addons: string[] = []): { key: string; limit: number | null } | null {
  const entry = VENDOR_ALLOWANCES[vendorId];
  const key = entry?.units[unit];
  if (!entry || !key) return null;
  const limit = entry.plans[plan]?.[key];
  if (limit === undefined || limit === null) return { key, limit: null };
  return { key, limit: limit + addonAllowanceBonus(vendorId, key, addons) };
}

export interface VendorScoreInput {
  calls: number;
  errors: number;
  latencyMsTotal: number;
  units: Record<string, number>;
  outcomes: Record<string, number>;
  costUsd: number;
}

/**
 * Value score 0–100: reliability 30%, output quality 30%, outcomes per dollar 40%.
 * Free vendors are judged on reliability and quality only. Null when there's no activity.
 */
export function scoreVendor(def: VendorDefinition, m: VendorScoreInput) {
  if (!m.calls && !m.costUsd) return null;
  const successRate = m.calls ? (m.calls - m.errors) / m.calls : 1;
  const avgLatency = m.calls ? m.latencyMsTotal / m.calls : 0;
  // Full marks under 1s, nothing above 10s.
  const latencyScore = avgLatency <= 1000 ? 1 : Math.max(0, 1 - (avgLatency - 1000) / 9000);
  const reliability = Math.round((successRate * 0.8 + latencyScore * 0.2) * 100);

  let quality = 100;
  if (def.qualityPenalty) {
    const bad = m.outcomes[def.qualityPenalty.outcome] || 0;
    const total = m.units[def.qualityPenalty.perUnit] || 0;
    quality = total ? Math.round(Math.max(0, 1 - (bad / total) * 2) * 100) : 100;
  }

  const target = def.outcomes.find((o) => o.targetPerUsd > 0);
  let value: number | null = null;
  if (target && m.costUsd > 0) {
    const perUsd = (m.outcomes[target.name] || 0) / m.costUsd;
    value = Math.round(Math.min(1, perUsd / target.targetPerUsd) * 100);
  }
  const score = value === null ? Math.round(reliability * 0.5 + quality * 0.5) : Math.round(reliability * 0.3 + quality * 0.3 + value * 0.4);
  return { reliability, quality, value, score, successRate: Math.round(successRate * 1000) / 10, avgLatencyMs: Math.round(avgLatency) };
}
