import { ADDON_CATALOG, allowanceFor, VENDOR_ALLOWANCES, vendorDefinition } from '@voxera/constants';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { ForbiddenError } from '../errors';
import { logger } from '../utils/logger';
import { addonsFor, planFor } from '../middleware/org-rate-limit';
import { noteVendorResult, vendorConfig, vendorDbReady, vendorState, VENDOR_UNAVAILABLE_MESSAGE } from './registry';

export const PLATFORM_ORG = '_platform';

const day = (d: Date) => d.toISOString().slice(0, 10);

/** Unit prices: the admin's override, else the catalog list price. */
export async function unitCosts(vendorId: string): Promise<Record<string, number>> {
  const def = vendorDefinition(vendorId);
  const cfg = await vendorConfig(vendorId);
  return { ...(def?.unitCostsUsd || {}), ...((cfg?.unitCostsUsd as Record<string, number>) || {}) };
}

export interface VendorCallRecord {
  units?: Record<string, number>;
  outcomes?: Record<string, number>;
  ok?: boolean;
  latencyMs?: number;
  /** False for outcome-only records (no call was made). */
  call?: boolean;
}

/** Adds to today's totals for this vendor and organization. Never throws. */
export async function recordVendorUsage(vendorId: string, organizationId: string | null | undefined, rec: VendorCallRecord, now = new Date()) {
  if (!vendorDbReady()) return;
  try {
    const costs = await unitCosts(vendorId);
    const inc: Record<string, number> = {};
    let cost = 0;
    for (const [unit, qty] of Object.entries(rec.units || {})) {
      if (!qty) continue;
      inc[`units.${unit}`] = qty;
      cost += qty * (costs[unit] || 0);
    }
    for (const [name, qty] of Object.entries(rec.outcomes || {})) if (qty) inc[`outcomes.${name}`] = qty;
    if (rec.call !== false) {
      inc.calls = 1;
      if (rec.ok === false) inc.failures = 1;
      if (rec.latencyMs) inc.latencyMsTotal = Math.round(rec.latencyMs);
    }
    if (cost) inc.costUsd = Math.round(cost * 1e6) / 1e6;
    if (!Object.keys(inc).length) return;
    await VendorUsageModel.updateOne(
      { vendorId, organizationId: organizationId || PLATFORM_ORG, day: day(now) },
      { $inc: inc, $setOnInsert: { month: day(now).slice(0, 7) } },
      { upsert: true }
    );
  } catch (err) {
    logger.warn({ err, vendorId }, 'Vendor usage could not be recorded');
  }
}

/** Something useful came out of a vendor call (a mention acted on, a creator added…). */
export function recordVendorOutcome(vendorId: string, organizationId: string | null | undefined, name: string, qty = 1) {
  return recordVendorUsage(vendorId, organizationId, { outcomes: { [name]: qty }, call: false });
}

/** How much of the monthly allowance this organization has used, for one allowance key. */
export async function allowanceUsed(vendorId: string, organizationId: string, allowanceKey: string, now = new Date()) {
  const entry = VENDOR_ALLOWANCES[vendorId];
  if (!entry || !vendorDbReady()) return 0;
  const units = Object.entries(entry.units).filter(([, key]) => key === allowanceKey).map(([unit]) => unit);
  const rows = await VendorUsageModel.find({ vendorId, organizationId, month: now.toISOString().slice(0, 7) }).select('units').lean();
  return rows.reduce((n, r) => n + units.reduce((m, u) => m + ((r.units as Record<string, number>)?.[u] || 0), 0), 0);
}

/**
 * Before a paid call: is the vendor on for this organization, and is there allowance left?
 * Throws a plan-limit error with a plain message otherwise.
 */
export async function assertVendorAvailable(vendorId: string, organizationId: string, need: Record<string, number> = {}) {
  const state = await vendorState(vendorId, { organizationId });
  if (!state.active) {
    throw new ForbiddenError(VENDOR_UNAVAILABLE_MESSAGE[state.reason] || 'This feature is temporarily unavailable.', { vendorId, reason: state.reason }, 'vendor_unavailable');
  }
  if (!vendorDbReady()) return;
  const plan = (await planFor(organizationId).catch(() => 'free')) as Parameters<typeof allowanceFor>[2];
  const addons = await addonsFor(organizationId).catch(() => [] as string[]);
  const wanted = new Map<string, { limit: number | null; qty: number }>();
  for (const [unit, qty] of Object.entries(need)) {
    const a = allowanceFor(vendorId, unit, plan, addons);
    if (!a) continue;
    const cur = wanted.get(a.key) || { limit: a.limit, qty: 0 };
    cur.qty += qty;
    wanted.set(a.key, cur);
  }
  for (const [key, { limit, qty }] of wanted) {
    if (limit === null) continue;
    const used = await allowanceUsed(vendorId, organizationId, key);
    if (used + qty > limit) {
      const name = vendorDefinition(vendorId)?.name || vendorId;
      throw new ForbiddenError(
        limit === 0
          ? `Your plan doesn’t include ${name} ${key}.${addonHint(vendorId)}`
          : `Your organization has used its ${limit.toLocaleString('en-US')} ${name} ${key} for this month.`,
        { vendorId, allowance: key, limit, used },
        'plan_limit'
      );
    }
  }
}

/** " Add X in Billing to get it." when an add-on would give this vendor's allowance. */
function addonHint(vendorId: string) {
  const addon = ADDON_CATALOG.find((a) => a.allowanceBonus[vendorId]);
  return addon ? ` Add “${addon.name}” in Billing to get it.` : '';
}

/** Runs a vendor call, timing it and recording the result and its units. */
export async function meteredCall<T>(
  vendorId: string,
  organizationId: string | null,
  fn: () => Promise<T>,
  unitsFor: (result: T) => Record<string, number> = () => ({}),
  isOk: (result: T) => boolean = () => true
): Promise<T> {
  const started = Date.now();
  try {
    const result = await fn();
    const ok = isOk(result);
    noteVendorResult(vendorId, ok);
    await recordVendorUsage(vendorId, organizationId, { units: unitsFor(result), ok, latencyMs: Date.now() - started });
    return result;
  } catch (err) {
    noteVendorResult(vendorId, false);
    await recordVendorUsage(vendorId, organizationId, { ok: false, latencyMs: Date.now() - started });
    throw err;
  }
}

/**
 * X bills reads per post returned. Checks the organization's monthly X read allowance (one read
 * up front), runs the call, then records how many posts actually came back.
 */
export async function meteredXRead<T>(organizationId: string, fn: () => Promise<T>, postsIn: (result: T) => number): Promise<T> {
  await assertVendorAvailable('x', organizationId, { read: 1 });
  return meteredCall('x', organizationId, fn, (r) => ({ read: Math.max(0, postsIn(r)) }));
}
