import type { Request, Response, NextFunction } from 'express';
import { PLAN_API_REQUESTS_PER_MINUTE, normalizePlanSlug } from '@voxera/constants';
import { getRedisClient } from '../../config/redis';
import { RateLimitError } from '../errors/rate-limit-error';
import { entitlementService } from '../../modules/billing/entitlement.service';
import { logger } from '../utils/logger';

const WINDOW_MS = 60_000;
const PLAN_CACHE_MS = 60_000;

const planCache = new Map<string, { slug: string; addons: string[]; until: number }>();
const memoryCounts = new Map<string, { count: number; resetAt: number }>();

async function cachedPlan(organizationId: string) {
  const cached = planCache.get(organizationId);
  if (cached && cached.until > Date.now()) return cached;
  const ent = await entitlementService.getEntitlement(organizationId);
  const entry = { slug: normalizePlanSlug(ent.planSlug) || 'free', addons: ent.addons || [], until: Date.now() + PLAN_CACHE_MS };
  planCache.set(organizationId, entry);
  if (planCache.size > 50_000) planCache.clear();
  return entry;
}

/** Organization's plan, cached for a minute so the budget check doesn't hit the database each time. */
export async function planFor(organizationId: string) {
  return (await cachedPlan(organizationId)).slug;
}

/** Organization's active add-ons (same one-minute cache as the plan). */
export async function addonsFor(organizationId: string) {
  return (await cachedPlan(organizationId)).addons;
}

/** Drops the cached plan after a purchase or cancellation so it applies at once. */
export function forgetPlan(organizationId: string) {
  planCache.delete(organizationId);
}

export function orgBudget(planSlug: string | null | undefined) {
  const slug = normalizePlanSlug(planSlug) || 'free';
  return PLAN_API_REQUESTS_PER_MINUTE[slug];
}

/** Counts this request in the organization's current one-minute window. Redis when ready, else memory. */
export async function countOrgRequest(organizationId: string, now = Date.now()) {
  const windowStart = Math.floor(now / WINDOW_MS) * WINDOW_MS;
  const key = `rl:org:${organizationId}:${windowStart}`;
  try {
    const redis = getRedisClient();
    if (redis.status === 'ready') {
      const [[, count]] = (await redis.multi().incr(key).pexpire(key, WINDOW_MS + 5_000).exec()) as [[unknown, number]];
      return { count: Number(count), resetAt: windowStart + WINDOW_MS };
    }
  } catch {
    // fall through to memory
  }
  const entry = memoryCounts.get(key) || { count: 0, resetAt: windowStart + WINDOW_MS };
  entry.count++;
  memoryCounts.set(key, entry);
  if (memoryCounts.size > 10_000) {
    for (const [k, v] of memoryCounts) if (v.resetAt <= now) memoryCounts.delete(k);
  }
  return entry;
}

/**
 * Per-organization budget by plan. Runs once the organization is known (after tenant context).
 * Fails open: if the plan or counter can't be read, the request goes through.
 */
export async function enforceOrgRateLimit(req: Request, res: Response, next: NextFunction) {
  const organizationId = req.tenantContext?.organizationId;
  if (!organizationId || process.env.ORG_RATE_LIMIT === 'off') return next();
  // Some routes resolve the tenant twice (router and route level); count the request once.
  const flagged = req as Request & { orgRateCounted?: boolean };
  if (flagged.orgRateCounted) return next();
  flagged.orgRateCounted = true;
  try {
    const limit = orgBudget(await planFor(organizationId));
    const { count, resetAt } = await countOrgRequest(organizationId);
    res.setHeader('X-Org-RateLimit-Limit', String(limit));
    res.setHeader('X-Org-RateLimit-Remaining', String(Math.max(0, limit - count)));
    if (count > limit) {
      const retryAfter = Math.max(1, Math.ceil((resetAt - Date.now()) / 1000));
      res.setHeader('Retry-After', String(retryAfter));
      return next(
        new RateLimitError(`Your organization has used its ${limit} requests for this minute. Try again in ${retryAfter} seconds, or upgrade for a higher limit.`, {
          scope: 'organization',
          limit,
          retryAfterSeconds: retryAfter,
        })
      );
    }
  } catch (err) {
    logger.warn({ err, organizationId }, 'Organization rate limit check failed; allowing the request');
  }
  return next();
}

/** For tests. */
export function resetOrgRateLimitState() {
  planCache.clear();
  memoryCounts.clear();
}
