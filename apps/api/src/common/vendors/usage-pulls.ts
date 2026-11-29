import { VendorReportedUsageModel } from '@voxera/db/models/vendor-reported-usage.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { logger } from '../utils/logger';
import { vendorDbReady, vendorKeys, vendorState } from './registry';

/**
 * Vendors whose APIs report our account's usage. Invoices themselves still arrive by email and
 * are entered in admin → Vendors → Bills; these numbers let finance check them before paying.
 * Each puller reads the vendor's own counter; `ourUnit` is the metered unit it compares with.
 */
export interface VendorUsageReading {
  unit: string;
  used: number | null;
  limit: number | null;
  remaining: number | null;
}

interface Puller {
  ourUnit: string | null;
  pull: (keys: Record<string, string>, fetchImpl: typeof fetch) => Promise<VendorUsageReading>;
}

const num = (v: unknown) => {
  const n = typeof v === 'string' ? Number(v.replace(/,/g, '')) : typeof v === 'number' ? v : NaN;
  return Number.isFinite(n) ? n : null;
};

async function getJson(url: string, init: RequestInit, fetchImpl: typeof fetch) {
  const res = await fetchImpl(url, { ...init, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  let body: any = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = {};
  }
  if (!res.ok) throw new Error(body?.detail || body?.message || body?.error || `HTTP ${res.status}`);
  return body;
}

export const USAGE_PULLERS: Record<string, Puller> = {
  /** X API v2 usage: posts consumed by the project this billing cycle, against its cap. */
  x: {
    ourUnit: 'read',
    pull: async (keys, f) => {
      if (!keys.bearerToken) throw new Error('Add the X app bearer token in Keys to pull usage.');
      const body = await getJson('https://api.x.com/2/usage/tweets', { headers: { Authorization: `Bearer ${keys.bearerToken}` } }, f);
      const used = num(body?.data?.project_usage);
      const limit = num(body?.data?.project_cap);
      return { unit: 'posts read', used, limit, remaining: used !== null && limit !== null ? Math.max(0, limit - used) : null };
    },
  },
  /** Modash account info: credits left on the plan. */
  modash: {
    ourUnit: null,
    pull: async (keys, f) => {
      if (!keys.apiKey) throw new Error('No Modash key saved.');
      const base = (process.env.MODASH_API_BASE || 'https://api.modash.io/v1').replace(/\/+$/, '');
      const body = await getJson(`${base}/user/info`, { headers: { Authorization: `Bearer ${keys.apiKey}` } }, f);
      const billing = body?.billing || body;
      return { unit: 'credits', used: null, limit: null, remaining: num(billing?.credits ?? billing?.creditsLeft) };
    },
  },
  /** NewsAPI.ai (Event Registry): tokens used and available on the plan. */
  newsapiai: {
    ourUnit: 'search',
    pull: async (keys, f) => {
      if (!keys.apiKey) throw new Error('No NewsAPI.ai key saved.');
      const body = await getJson(`https://eventregistry.org/api/v1/usage?apiKey=${encodeURIComponent(keys.apiKey)}`, {}, f);
      const used = num(body?.usedTokens);
      const available = num(body?.availableTokens);
      return { unit: 'tokens', used, limit: used !== null && available !== null ? used + available : null, remaining: available };
    },
  },
};

/** Our metered count of one unit for a vendor in a month (all organizations). */
async function ourMonthUnits(vendorId: string, unit: string, month: string) {
  const rows = await VendorUsageModel.aggregate([{ $match: { vendorId, month } }, { $group: { _id: null, n: { $sum: `$units.${unit}` } } }]);
  return Number(rows[0]?.n || 0);
}

export function usageGapPercent(vendorUsed: number | null, ours: number | null) {
  if (vendorUsed === null || ours === null || vendorUsed <= 0) return null;
  return Math.round((Math.abs(vendorUsed - ours) / vendorUsed) * 1000) / 10;
}

/**
 * Pulls each vendor's own usage numbers (vendors that are on and have keys), at most every
 * `minHours`. Failures are stored on the row so the console shows why numbers are missing.
 */
export async function pullVendorUsage(now = new Date(), opts: { minHours?: number; only?: string; fetchImpl?: typeof fetch } = {}) {
  if (!vendorDbReady()) return { pulled: 0 };
  const month = now.toISOString().slice(0, 7);
  const minMs = (opts.minHours ?? 6) * 3_600_000;
  let pulled = 0;
  for (const [vendorId, puller] of Object.entries(USAGE_PULLERS)) {
    if (opts.only && opts.only !== vendorId) continue;
    const last = await VendorReportedUsageModel.findOne({ vendorId, month }).select('fetchedAt').lean();
    if (last && now.getTime() - new Date(last.fetchedAt).getTime() < minMs) continue;
    const keys = await vendorKeys(vendorId);
    const state = await vendorState(vendorId);
    if (!state.active && state.reason !== 'budget') continue;
    let reading: VendorUsageReading | null = null;
    let error: string | null = null;
    try {
      reading = await puller.pull(keys, opts.fetchImpl || fetch);
    } catch (err) {
      error = err instanceof Error ? err.message.slice(0, 300) : String(err);
      logger.warn({ vendorId, err: error }, 'Vendor usage pull failed');
    }
    const ours = puller.ourUnit ? await ourMonthUnits(vendorId, puller.ourUnit, month) : null;
    await VendorReportedUsageModel.updateOne(
      { vendorId, month },
      {
        $set: {
          fetchedAt: now,
          error,
          ourUnits: ours,
          ...(reading ? { unit: reading.unit, used: reading.used, limit: reading.limit, remaining: reading.remaining, gapPercent: usageGapPercent(reading.used, ours) } : {}),
        },
      },
      { upsert: true }
    );
    pulled++;
  }
  return { pulled };
}
