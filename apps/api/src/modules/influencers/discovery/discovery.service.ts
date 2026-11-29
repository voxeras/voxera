import crypto from 'crypto';
import { allowanceFor } from '@voxera/constants';
import { CreatorProfileCacheModel } from '@voxera/db/models/creator-profile-cache.model';
import { InfluencerModel } from '@voxera/db/models/influencer.model';
import { getRedisClient } from '../../../config/redis';
import { BadRequestError } from '../../../common/errors';
import { addonsFor, planFor } from '../../../common/middleware/org-rate-limit';
import {
  allowanceUsed,
  assertVendorAvailable,
  noteVendorResult,
  pickVendor,
  recordVendorOutcome,
  recordVendorUsage,
  vendorKeys,
  vendorState,
  VENDOR_UNAVAILABLE_MESSAGE,
} from '../../../common/vendors';
import { modashProvider } from './modash';
import { CreatorDataError, type CreatorDataProvider, type CreatorNetwork, type CreatorProfile, type CreatorSearchFilters, type CreatorSearchResult } from './types';

const PROVIDERS: Record<string, CreatorDataProvider> = { modash: modashProvider };
const SEARCH_CACHE_MS = 24 * 3_600_000;
const memory = new Map<string, { at: number; value: unknown }>();

async function cacheGet<T>(key: string, ttlMs: number): Promise<T | null> {
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      const raw = await redis.get(key);
      return raw ? (JSON.parse(raw) as T) : null;
    }
  } catch {
    // fall through
  }
  const hit = memory.get(key);
  return hit && Date.now() - hit.at < ttlMs ? (hit.value as T) : null;
}

async function cacheSet(key: string, value: unknown, ttlMs: number) {
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      await redis.set(key, JSON.stringify(value), 'PX', ttlMs);
      return;
    }
  } catch {
    // fall through
  }
  memory.set(key, { at: Date.now(), value });
  if (memory.size > 500) memory.clear();
}

/** The active creator-data vendor with its key, or a plain explanation of why there isn't one. */
async function activeProvider(organizationId: string) {
  const vendorId = await pickVendor('creator_data', { organizationId });
  if (!vendorId) {
    const state = await vendorState('modash', { organizationId });
    throw new BadRequestError(state.active ? 'Creator discovery isn’t set up yet.' : VENDOR_UNAVAILABLE_MESSAGE[state.reason] || 'Creator discovery isn’t available right now.');
  }
  const provider = PROVIDERS[vendorId];
  const key = (await vendorKeys(vendorId)).apiKey;
  if (!provider || !key) throw new BadRequestError('Creator discovery isn’t set up yet. An admin needs to add the vendor’s API key.');
  return { vendorId, provider, key };
}

async function metered<T>(vendorId: string, organizationId: string, units: (r: T) => Record<string, number>, fn: () => Promise<T>): Promise<T> {
  const started = Date.now();
  try {
    const result = await fn();
    noteVendorResult(vendorId, true);
    await recordVendorUsage(vendorId, organizationId, { units: units(result), ok: true, latencyMs: Date.now() - started });
    return result;
  } catch (err) {
    const retryable = err instanceof CreatorDataError ? err.retryable : true;
    // A 404 for one creator or an out-of-credit account isn't the vendor being down.
    noteVendorResult(vendorId, !retryable);
    await recordVendorUsage(vendorId, organizationId, { ok: false, latencyMs: Date.now() - started });
    if (err instanceof CreatorDataError) throw new BadRequestError(err.message);
    throw err;
  }
}

export function searchCacheKey(vendorId: string, f: CreatorSearchFilters) {
  const norm = JSON.stringify({ ...f, keywords: (f.keywords || '').trim().toLowerCase(), page: f.page || 1 });
  return `creators:search:${vendorId}:${crypto.createHash('sha1').update(norm).digest('hex')}`;
}

export class DiscoveryService {
  /** Whether discovery can be used, and how much of this month's allowance is left. */
  async status(organizationId: string) {
    const vendorId = await pickVendor('creator_data', { organizationId });
    const keys = vendorId ? await vendorKeys(vendorId) : {};
    const plan = (await planFor(organizationId).catch(() => 'free')) as Parameters<typeof allowanceFor>[2];
    const addons = await addonsFor(organizationId).catch(() => [] as string[]);
    const allowance = async (unit: string) => {
      const a = allowanceFor('modash', unit, plan, addons);
      return { used: a ? await allowanceUsed('modash', organizationId, a.key) : 0, limit: a?.limit ?? null };
    };
    return {
      available: Boolean(vendorId && keys.apiKey),
      vendorId,
      searches: await allowance('search'),
      reports: await allowance('report'),
    };
  }

  /** One page of creators. A repeated search within 24 hours is free (served from the cache). */
  async search(organizationId: string, filters: CreatorSearchFilters): Promise<CreatorSearchResult & { cached: boolean }> {
    const { vendorId, provider, key } = await activeProvider(organizationId);
    const cacheKey = searchCacheKey(vendorId, filters);
    const cached = await cacheGet<CreatorSearchResult>(cacheKey, SEARCH_CACHE_MS);
    if (cached) return { ...cached, cached: true };
    await assertVendorAvailable(vendorId, organizationId, { search: 1 });
    const result = await metered(vendorId, organizationId, (r: CreatorSearchResult) => ({ search: 1, search_result: r.creators.length }), () => provider.search(filters, key));
    await cacheSet(cacheKey, result, SEARCH_CACHE_MS);
    return { ...result, cached: false };
  }

  /** Full profile with audience. Reports are shared across organizations for 30 days. */
  async profile(organizationId: string, network: CreatorNetwork, externalId: string): Promise<CreatorProfile & { cached: boolean }> {
    const { vendorId, provider, key } = await activeProvider(organizationId);
    const hit = await CreatorProfileCacheModel.findOne({ provider: vendorId, network, externalId }).lean();
    if (hit) return { ...(hit.profile as unknown as CreatorProfile), cached: true };
    await assertVendorAvailable(vendorId, organizationId, { report: 1 });
    const profile = await metered(vendorId, organizationId, () => ({ report: 1 }), () => provider.profile(network, externalId, key));
    await CreatorProfileCacheModel.updateOne(
      { provider: vendorId, network, externalId },
      { $set: { profile, fetchedAt: new Date() } },
      { upsert: true }
    );
    return { ...profile, cached: false };
  }

  async locations(organizationId: string, network: CreatorNetwork, query: string) {
    if (query.trim().length < 2) return [];
    const { vendorId, provider, key } = await activeProvider(organizationId);
    const cacheKey = `creators:locations:${vendorId}:${network}:${query.trim().toLowerCase()}`;
    const cached = await cacheGet<Array<{ id: number; name: string }>>(cacheKey, 7 * 86_400_000);
    if (cached) return cached;
    const list = await metered(vendorId, organizationId, () => ({}), () => provider.locations(network, query.trim(), key));
    await cacheSet(cacheKey, list, 7 * 86_400_000);
    return list;
  }

  /** Saves a discovered creator to the workspace's list (once), linked to the vendor profile. */
  async add(organizationId: string, workspaceId: string, userId: string, network: CreatorNetwork, externalId: string) {
    const existing = await InfluencerModel.findOne({ workspaceId, 'discovery.network': network, 'discovery.externalId': externalId });
    if (existing) return { influencer: existing, created: false };
    const p = await this.profile(organizationId, network, externalId);
    const influencer = await InfluencerModel.create({
      organizationId,
      workspaceId,
      name: (p.fullName || p.username || 'Creator').slice(0, 120),
      ...(p.country && /^[A-Z]{2}$/i.test(p.country) ? { country: p.country.toUpperCase() } : {}),
      handles: [{ provider: network, handle: p.username || externalId, ...(p.url ? { url: p.url } : {}), followers: p.followers }],
      niches: [],
      stage: 'prospect',
      ownerUserId: userId,
      discovery: {
        provider: 'modash',
        network,
        externalId,
        engagementRate: p.engagementRate,
        credibility: p.audience.credibility,
        topCountries: p.audience.topCountries.map((c) => ({ code: c.code, share: c.share })),
        refreshedAt: new Date(),
      },
    });
    await recordVendorOutcome('modash', organizationId, 'creator_added');
    return { influencer, created: true };
  }
}

export const discoveryService = new DiscoveryService();
