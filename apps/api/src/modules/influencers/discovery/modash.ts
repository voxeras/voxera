import {
  CreatorDataError,
  type CreatorDataProvider,
  type CreatorLocation,
  type CreatorNetwork,
  type CreatorProfile,
  type CreatorSearchFilters,
  type CreatorSearchResult,
  type CreatorSummary,
} from './types';

/**
 * Modash Discovery API (https://docs.modash.io). Bearer key. Search returns "lookalikes" with a
 * profile each; a report adds the audience (credibility, countries, genders, ages).
 * Billing: 0.01 credit per search result, 1 credit per report.
 */
/** MODASH_API_BASE points staging or tests at a sandbox; production uses the real API. */
const BASE = (process.env.MODASH_API_BASE || 'https://api.modash.io/v1').replace(/\/+$/, '');
const PAGE_SIZE = 15;

async function call<T>(path: string, key: string, init: RequestInit, fetchImpl: typeof fetch): Promise<T> {
  const res = await fetchImpl(`${BASE}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', Accept: 'application/json', ...(init.headers || {}) },
    signal: AbortSignal.timeout(20_000),
  });
  const text = await res.text();
  let body: any = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = { message: text.slice(0, 200) };
  }
  if (!res.ok || body?.error === true) {
    const message = body?.message || `HTTP ${res.status}`;
    if (res.status === 401 || res.status === 403) throw new CreatorDataError('Modash rejected the API key.', res.status, false);
    if (res.status === 402) throw new CreatorDataError('The Modash account is out of credits.', res.status, false);
    if (res.status === 404) throw new CreatorDataError('Modash has no data for this creator.', 404, false);
    throw new CreatorDataError(`Modash: ${message}`, res.status, res.status === 429 || res.status >= 500);
  }
  return body as T;
}

/** Turns our filters into a Modash search body. */
export function buildModashSearch(f: CreatorSearchFilters) {
  const influencer: Record<string, unknown> = {};
  if (f.followersMin != null || f.followersMax != null) influencer.followers = { ...(f.followersMin != null ? { min: f.followersMin } : {}), ...(f.followersMax != null ? { max: f.followersMax } : {}) };
  if (f.engagementRateMin != null) influencer.engagementRate = f.engagementRateMin;
  if (f.creatorLocationIds?.length) influencer.location = f.creatorLocationIds;
  if (f.language) influencer.language = f.language;
  const words = (f.keywords || '').trim();
  if (words) {
    // #tags and @mentions are searched as content relevance; other words as bio/topic keywords.
    const tokens = words.split(/[\s,]+/).filter(Boolean);
    const relevance = tokens.filter((t) => t.startsWith('#') || t.startsWith('@'));
    const plain = tokens.filter((t) => !t.startsWith('#') && !t.startsWith('@'));
    if (relevance.length) influencer.relevance = relevance;
    if (plain.length) influencer.keywords = plain.join(' ');
  }
  const audience: Record<string, unknown> = {};
  if (f.audienceLocationIds?.length) audience.location = f.audienceLocationIds.map((id) => ({ id, weight: 0.2 }));
  if (f.credibilityMin != null) audience.credibility = f.credibilityMin;
  return {
    page: Math.max(0, (f.page || 1) - 1),
    sort: { field: 'followers', direction: 'desc' },
    filter: { influencer, ...(Object.keys(audience).length ? { audience } : {}) },
  };
}

export function mapModashSummary(network: CreatorNetwork, row: any): CreatorSummary | null {
  const p = row?.profile || row;
  const externalId = String(row?.userId || p?.userId || '');
  if (!externalId) return null;
  return {
    externalId,
    network,
    username: String(p?.username || p?.handle || ''),
    fullName: String(p?.fullname || p?.fullName || p?.username || ''),
    url: p?.url ? String(p.url) : null,
    picture: p?.picture ? String(p.picture) : null,
    followers: Number(p?.followers || 0),
    engagementRate: p?.engagementRate != null ? Number(p.engagementRate) : null,
    engagements: p?.engagements != null ? Number(p.engagements) : null,
  };
}

export function mapModashReport(network: CreatorNetwork, externalId: string, body: any): CreatorProfile {
  const pr = body?.profile || {};
  const base = mapModashSummary(network, { userId: externalId, profile: pr.profile || pr }) || {
    externalId,
    network,
    username: '',
    fullName: '',
    url: null,
    picture: null,
    followers: 0,
    engagementRate: null,
    engagements: null,
  };
  const aud = pr.audience || {};
  const share = (x: any) => Math.round(Number(x?.weight || 0) * 1000) / 1000;
  return {
    ...base,
    bio: String(pr.bio || pr.profile?.bio || ''),
    country: pr.country ? String(pr.country) : null,
    averageLikes: pr.avgLikes != null ? Number(pr.avgLikes) : null,
    averageViews: pr.avgViews != null ? Number(pr.avgViews) : null,
    audience: {
      credibility: aud.credibility != null ? Number(aud.credibility) : null,
      topCountries: (aud.geoCountries || []).slice(0, 5).map((c: any) => ({ code: String(c.code || ''), name: String(c.name || c.code || ''), share: share(c) })),
      genders: (aud.genders || []).map((g: any) => ({ gender: String(g.code || g.gender || ''), share: share(g) })),
      ages: (aud.ages || []).map((a: any) => ({ range: String(a.code || a.range || ''), share: share(a) })),
    },
  };
}

export const modashProvider: CreatorDataProvider = {
  vendorId: 'modash',

  async search(filters, key, fetchImpl = fetch): Promise<CreatorSearchResult> {
    const body = await call<any>(`/${filters.network}/search`, key, { method: 'POST', body: JSON.stringify(buildModashSearch(filters)) }, fetchImpl);
    const rows: any[] = Array.isArray(body?.lookalikes) ? body.lookalikes : Array.isArray(body?.directs) ? body.directs : [];
    return {
      creators: rows.slice(0, PAGE_SIZE).map((r) => mapModashSummary(filters.network, r)).filter((c): c is CreatorSummary => Boolean(c)),
      total: Number(body?.total || rows.length),
      page: filters.page || 1,
    };
  },

  async profile(network, externalId, key, fetchImpl = fetch): Promise<CreatorProfile> {
    const body = await call<any>(`/${network}/profile/${encodeURIComponent(externalId)}/report`, key, { method: 'GET' }, fetchImpl);
    return mapModashReport(network, externalId, body);
  },

  async locations(network, query, key, fetchImpl = fetch): Promise<CreatorLocation[]> {
    const body = await call<any>(`/${network}/locations?query=${encodeURIComponent(query)}&limit=10`, key, { method: 'GET' }, fetchImpl);
    return (body?.locations || []).map((l: any) => ({ id: Number(l.id), name: String(l.title || l.name || '') })).filter((l: CreatorLocation) => l.id && l.name);
  },
};
