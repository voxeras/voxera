import mongoose from 'mongoose';
import { VENDOR_CATALOG, vendorDefinition, type VendorCategory } from '@voxera/constants';
import { VendorConfigModel, type IVendorConfigDocument } from '@voxera/db/models/vendor-config.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { decryptVendorKeys } from '@voxera/db';
import { getRedisClient } from '../../config/redis';
import { logger } from '../utils/logger';
import { planFor } from '../middleware/org-rate-limit';

/**
 * Decides whether a vendor may be used right now, for this organization, and which vendor
 * in a category goes first. Settings come from the admin console (VendorConfig), cached for
 * 15 seconds and dropped immediately when an admin publishes a change.
 */
export const VENDORS_CHANGED_CHANNEL = 'vendors:changed';
const CACHE_MS = 15_000;
const SPEND_CACHE_MS = 60_000;

type Config = Pick<IVendorConfigDocument, 'vendorId' | 'enabled' | 'priority' | 'rollout' | 'window' | 'keysEncrypted' | 'monthlyBudgetUsd' | 'hardCap' | 'unitCostsUsd'>;

let cache: { at: number; byId: Map<string, Config> } | null = null;
let subscribed = false;
const spendCache = new Map<string, { at: number; usd: number }>();

export function invalidateVendorCache() {
  cache = null;
  spendCache.clear();
}

function subscribeOnce() {
  if (subscribed) return;
  subscribed = true;
  try {
    const sub = getRedisClient().duplicate();
    sub.subscribe(VENDORS_CHANGED_CHANNEL).catch(() => undefined);
    sub.on('message', () => invalidateVendorCache());
  } catch {
    // No Redis (tests, scripts): the 15-second cache still applies.
  }
}

/** Without a database connection (scripts, unit tests) vendors behave as if no settings were saved. */
let dbReadyOverride: boolean | null = null;
export function vendorDbReady() {
  return dbReadyOverride ?? mongoose.connection.readyState === 1;
}
/** Tests only: pretend the database is (or isn't) connected. */
export function setVendorDbReadyForTests(value: boolean | null) {
  dbReadyOverride = value;
}

async function configs(): Promise<Map<string, Config>> {
  if (!vendorDbReady()) return new Map();
  subscribeOnce();
  if (cache && Date.now() - cache.at < CACHE_MS) return cache.byId;
  const rows = await VendorConfigModel.find({}).lean();
  cache = { at: Date.now(), byId: new Map(rows.map((r) => [r.vendorId, r as Config])) };
  return cache.byId;
}

export async function vendorConfig(vendorId: string): Promise<Config | null> {
  return (await configs()).get(vendorId) || null;
}

// ---- Circuit breaker (per process) ----
const breaker = new Map<string, { failures: number; openUntil: number }>();
const BREAKER_FAILURES = 5;
const BREAKER_OPEN_MS = 60_000;

export function breakerOpen(vendorId: string, now = Date.now()) {
  const b = breaker.get(vendorId);
  return Boolean(b && b.openUntil > now);
}

export function noteVendorResult(vendorId: string, ok: boolean, now = Date.now()) {
  const b = breaker.get(vendorId) || { failures: 0, openUntil: 0 };
  if (ok) {
    b.failures = 0;
    b.openUntil = 0;
  } else {
    b.failures++;
    if (b.failures >= BREAKER_FAILURES) {
      b.openUntil = now + BREAKER_OPEN_MS;
      b.failures = 0;
      logger.warn({ vendorId }, 'Vendor circuit breaker opened after repeated failures');
    }
  }
  breaker.set(vendorId, b);
}

export function resetVendorState() {
  breaker.clear();
  invalidateVendorCache();
}

/** HH:mm in a time zone. */
function localMinutes(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now);
  const h = Number(parts.find((p) => p.type === 'hour')?.value || 0);
  const m = Number(parts.find((p) => p.type === 'minute')?.value || 0);
  return h * 60 + m;
}

export function insideWindow(window: Config['window'] | undefined, now = new Date()) {
  if (!window?.enabled) return true;
  const toMin = (s: string) => Number(s.slice(0, 2)) * 60 + Number(s.slice(3, 5));
  const start = toMin(window.start);
  const end = toMin(window.end);
  const cur = localMinutes(now, window.timezone || 'UTC');
  // A window like 22:00–06:00 crosses midnight.
  return start <= end ? cur >= start && cur <= end : cur >= start || cur <= end;
}

export async function monthSpendUsd(vendorId: string, now = new Date()) {
  if (!vendorDbReady()) return 0;
  const cached = spendCache.get(vendorId);
  if (cached && Date.now() - cached.at < SPEND_CACHE_MS) return cached.usd;
  const month = now.toISOString().slice(0, 7);
  const [row] = await VendorUsageModel.aggregate([{ $match: { vendorId, month } }, { $group: { _id: null, usd: { $sum: '$costUsd' } } }]);
  const usd = row?.usd || 0;
  spendCache.set(vendorId, { at: Date.now(), usd });
  return usd;
}

export type VendorState = { active: true } | { active: false; reason: 'not_integrated' | 'off' | 'outside_window' | 'not_in_rollout' | 'failing' | 'budget' };

/**
 * Whether the vendor can be used now for this organization. Vendors already built into the
 * product (defaultOn) stay on until an admin saves settings for them, so adding this layer
 * changes nothing on its own; contract vendors such as Webz.io start off.
 */
export async function vendorState(vendorId: string, ctx: { organizationId?: string | null } = {}, now = new Date()): Promise<VendorState> {
  const def = vendorDefinition(vendorId);
  if (!def || !def.available) return { active: false, reason: 'not_integrated' };
  const cfg = await vendorConfig(vendorId);
  // Vendors that need a contract and key stay off until an admin switches them on.
  if (!cfg && !def.defaultOn) return { active: false, reason: 'off' };
  if (cfg) {
    if (!cfg.enabled) return { active: false, reason: 'off' };
    if (!insideWindow(cfg.window, now)) return { active: false, reason: 'outside_window' };
    if (cfg.rollout?.mode === 'orgs' && !(ctx.organizationId && cfg.rollout.organizationIds.includes(ctx.organizationId))) {
      return { active: false, reason: 'not_in_rollout' };
    }
    if (cfg.rollout?.mode === 'plans') {
      const plan = ctx.organizationId ? await planFor(ctx.organizationId).catch(() => 'free') : null;
      if (!plan || !cfg.rollout.plans.includes(plan)) return { active: false, reason: 'not_in_rollout' };
    }
    if (cfg.hardCap && cfg.monthlyBudgetUsd != null && (await monthSpendUsd(vendorId, now)) >= cfg.monthlyBudgetUsd) {
      return { active: false, reason: 'budget' };
    }
  }
  if (breakerOpen(vendorId)) return { active: false, reason: 'failing' };
  return { active: true };
}

/** Vendors in a category, first choice first (admin priority, then catalog order). */
export async function vendorsInOrder(category: VendorCategory) {
  const byId = await configs();
  return VENDOR_CATALOG.filter((v) => v.category === category && v.available)
    .map((v, i) => ({ id: v.id, priority: byId.get(v.id)?.priority ?? 100 + i }))
    .sort((a, b) => a.priority - b.priority)
    .map((v) => v.id);
}

/** The first vendor in the category that is active for this organization, or null. */
export async function pickVendor(category: VendorCategory, ctx: { organizationId?: string | null } = {}) {
  for (const id of await vendorsInOrder(category)) {
    if ((await vendorState(id, ctx)).active) return id;
  }
  return null;
}

/** Keys saved in the admin console, falling back to environment variables. */
export async function vendorKeys(vendorId: string): Promise<Record<string, string>> {
  const def = vendorDefinition(vendorId);
  const cfg = await vendorConfig(vendorId);
  let saved: Record<string, string> = {};
  try {
    saved = decryptVendorKeys(cfg?.keysEncrypted);
  } catch (err) {
    logger.error({ err, vendorId }, 'Vendor keys could not be decrypted; using environment variables');
  }
  const out: Record<string, string> = {};
  for (const f of def?.keyFields || []) {
    const value = saved[f.field] || process.env[f.env];
    if (value) out[f.field] = value;
  }
  return out;
}

export const VENDOR_UNAVAILABLE_MESSAGE: Record<string, string> = {
  not_integrated: 'This feature isn’t available yet.',
  off: 'This feature is temporarily unavailable.',
  outside_window: 'This feature is only available at certain times. Try again later.',
  not_in_rollout: 'This feature isn’t available for your organization yet.',
  failing: 'This feature is temporarily unavailable. We’re on it.',
  budget: 'This feature is temporarily unavailable.',
};
