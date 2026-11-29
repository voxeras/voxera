import type { FetchedReview } from './review-sources';
import { vendorKeys } from '../../common/vendors';

/**
 * Trustpilot and Yelp. Trustpilot: public reviews with the app API key, replies with a
 * business-user OAuth token (authorization code flow). Yelp Fusion: up to 3 review excerpts
 * per business and no reply API, so Yelp is view-only and content must not be kept stale.
 */

const TP_API = 'https://api.trustpilot.com/v1';
const TP_AUTH = 'https://authenticate.trustpilot.com';
const TP_TOKEN = `${TP_API}/oauth/oauth-business-users-for-applications`;

export interface TrustpilotConfig {
  apiKey: string;
  apiSecret: string;
  redirectUri: string;
}

export interface TrustpilotTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}

/** Partner credentials: saved in admin → Vendors → Trustpilot → Keys, or the env vars as a fallback. */
export async function trustpilotConfig(): Promise<TrustpilotConfig | null> {
  const keys = await vendorKeys('trustpilot');
  if (!keys.apiKey || !keys.apiSecret) return null;
  const api = (process.env.API_URL || `http://localhost:${process.env.PORT || 4000}`).replace(/\/+$/, '');
  return { apiKey: keys.apiKey, apiSecret: keys.apiSecret, redirectUri: process.env.TRUSTPILOT_REDIRECT_URI || `${api}/api/v1/reviews/sources/trustpilot/callback` };
}

/** Yelp Fusion key: admin console first, then YELP_API_KEY. */
export async function yelpApiKey(): Promise<string | null> {
  return (await vendorKeys('yelp')).apiKey || null;
}

/** Yelp's terms only allow caching its content for 24 hours. */
export const YELP_MAX_AGE_MS = 24 * 3_600_000;

async function readJson(res: Response) {
  const text = await res.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return { message: text.slice(0, 200) };
  }
}

export function trustpilotAuthorizeUrl(cfg: TrustpilotConfig, state: string) {
  const q = new URLSearchParams({ client_id: cfg.apiKey, redirect_uri: cfg.redirectUri, response_type: 'code', state });
  return `${TP_AUTH}?${q}`;
}

async function tokenRequest(cfg: TrustpilotConfig, path: string, form: Record<string, string>, fetchImpl: typeof fetch): Promise<TrustpilotTokens> {
  const res = await fetchImpl(`${TP_TOKEN}/${path}`, {
    method: 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${cfg.apiKey}:${cfg.apiSecret}`).toString('base64')}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(form).toString(),
    signal: AbortSignal.timeout(15_000),
  });
  const body: any = await readJson(res);
  if (!res.ok || !body.access_token) throw new Error(body.error_description || body.message || 'Trustpilot sign-in failed. Connect Trustpilot again.');
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    expiresAt: Date.now() + Number(body.expires_in || 3600) * 1000,
  };
}

export function trustpilotExchangeCode(cfg: TrustpilotConfig, code: string, fetchImpl: typeof fetch = fetch) {
  return tokenRequest(cfg, 'accesstoken', { grant_type: 'authorization_code', code, redirect_uri: cfg.redirectUri }, fetchImpl);
}

export function trustpilotRefresh(cfg: TrustpilotConfig, refreshToken: string, fetchImpl: typeof fetch = fetch) {
  return tokenRequest(cfg, 'refresh', { grant_type: 'refresh_token', refresh_token: refreshToken }, fetchImpl);
}

/** Looks up the business unit for a domain such as "acme.com". */
export async function findTrustpilotBusinessUnit(cfg: TrustpilotConfig, domain: string, fetchImpl: typeof fetch = fetch) {
  const res = await fetchImpl(`${TP_API}/business-units/find?name=${encodeURIComponent(domain)}`, { headers: { apikey: cfg.apiKey }, signal: AbortSignal.timeout(15_000) });
  const body: any = await readJson(res);
  if (res.status === 404) throw new Error(`Trustpilot has no business page for ${domain}.`);
  if (!res.ok || !body.id) throw new Error(body.message || 'Trustpilot did not find that business.');
  return { id: String(body.id), name: String(body.displayName || body.name?.identifying || domain), url: `https://www.trustpilot.com/review/${domain}` };
}

export function mapTrustpilotReview(r: any): FetchedReview {
  return {
    providerReviewId: String(r.id),
    rating: typeof r.stars === 'number' ? r.stars : null,
    recommendation: null,
    text: [r.title, r.text].filter(Boolean).join('\n\n'),
    authorName: r.consumer?.displayName || 'Trustpilot user',
    authorAvatarUrl: null,
    reviewedAt: new Date(r.createdAt || Date.now()),
    replyTarget: String(r.id),
    platformReply: r.companyReply?.text ? { text: r.companyReply.text, at: new Date(r.companyReply.createdAt || Date.now()) } : null,
  };
}

/** The newest 100 reviews, through the private endpoint (includes reviews the public one hides). */
export async function fetchTrustpilotReviews(businessUnitId: string, accessToken: string, fetchImpl: typeof fetch = fetch) {
  const res = await fetchImpl(`${TP_API}/private/business-units/${encodeURIComponent(businessUnitId)}/reviews?perPage=100&orderBy=createdat.desc`, {
    headers: { Authorization: `Bearer ${accessToken}` },
    signal: AbortSignal.timeout(20_000),
  });
  const body: any = await readJson(res);
  if (res.status === 401) throw Object.assign(new Error('Trustpilot token expired'), { status: 401 });
  if (!res.ok) throw new Error(body.message || `Trustpilot reviews failed (${res.status})`);
  return (body.reviews || []).map((r: any) => ({ ...mapTrustpilotReview(r), url: `https://www.trustpilot.com/reviews/${r.id}` }));
}

export async function replyTrustpilot(reviewId: string, accessToken: string, text: string, fetchImpl: typeof fetch = fetch) {
  const res = await fetchImpl(`${TP_API}/private/reviews/${encodeURIComponent(reviewId)}/reply`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ message: text }),
    signal: AbortSignal.timeout(15_000),
  });
  if (res.status === 401) throw Object.assign(new Error('Trustpilot token expired'), { status: 401 });
  if (!res.ok) {
    const body: any = await readJson(res);
    throw new Error(body.message || `Trustpilot reply failed (${res.status})`);
  }
}

// ---- Yelp ----

export async function fetchYelpBusiness(id: string, apiKey: string, fetchImpl: typeof fetch = fetch) {
  const res = await fetchImpl(`https://api.yelp.com/v3/businesses/${encodeURIComponent(id)}`, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(15_000) });
  const body: any = await readJson(res);
  if (res.status === 404) throw new Error('Yelp has no business with that id. Use the part after /biz/ in its Yelp link.');
  if (!res.ok || !body.id) throw new Error(body.error?.description || 'Yelp did not return that business.');
  return { id: String(body.id), name: String(body.name || id), url: String(body.url || `https://www.yelp.com/biz/${id}`).split('?')[0] };
}

/** Yelp returns at most 3 excerpts. Time is "YYYY-MM-DD HH:mm:ss" in Pacific time; treat as UTC-8. */
export function mapYelpReview(r: any): FetchedReview & { url: string | null } {
  const when = r.time_created ? new Date(`${String(r.time_created).replace(' ', 'T')}-08:00`) : new Date();
  return {
    providerReviewId: String(r.id),
    rating: typeof r.rating === 'number' ? r.rating : null,
    recommendation: null,
    text: String(r.text || ''),
    authorName: r.user?.name || 'Yelp user',
    authorAvatarUrl: r.user?.image_url || null,
    reviewedAt: Number.isNaN(when.getTime()) ? new Date() : when,
    replyTarget: String(r.id),
    platformReply: null,
    url: r.url ? String(r.url).split('?')[0] : null,
  };
}

export async function fetchYelpReviews(businessId: string, apiKey: string, fetchImpl: typeof fetch = fetch) {
  const res = await fetchImpl(`https://api.yelp.com/v3/businesses/${encodeURIComponent(businessId)}/reviews?limit=3&sort_by=newest`, {
    headers: { Authorization: `Bearer ${apiKey}` },
    signal: AbortSignal.timeout(15_000),
  });
  const body: any = await readJson(res);
  if (!res.ok) throw new Error(body.error?.description || `Yelp reviews failed (${res.status})`);
  return (body.reviews || []).map(mapYelpReview);
}
