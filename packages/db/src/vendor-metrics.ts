import { VendorUsageModel } from './models/vendor-usage.model';

export interface VendorMonthMetrics {
  calls: number;
  failures: number;
  latencyMsTotal: number;
  units: Record<string, number>;
  outcomes: Record<string, number>;
  costUsd: number;
}

function addInto(target: Record<string, number>, source: Record<string, number> | undefined) {
  for (const [k, v] of Object.entries(source || {})) target[k] = (target[k] || 0) + (Number(v) || 0);
}

/** One vendor's totals for a month (YYYY-MM), across organizations. */
export async function vendorMonthMetrics(vendorId: string, month: string): Promise<VendorMonthMetrics> {
  const rows = await VendorUsageModel.find({ vendorId, month }).select('units outcomes costUsd calls failures latencyMsTotal').lean();
  const m: VendorMonthMetrics = { calls: 0, failures: 0, latencyMsTotal: 0, units: {}, outcomes: {}, costUsd: 0 };
  for (const r of rows) {
    m.calls += r.calls || 0;
    m.failures += r.failures || 0;
    m.latencyMsTotal += r.latencyMsTotal || 0;
    m.costUsd += r.costUsd || 0;
    addInto(m.units, r.units as Record<string, number>);
    addInto(m.outcomes, r.outcomes as Record<string, number>);
  }
  m.costUsd = Math.round(m.costUsd * 100) / 100;
  return m;
}

/** Daily series and top organizations for the admin usage tab. */
export async function vendorUsageDetail(vendorId: string, sinceDay: string) {
  const rows = await VendorUsageModel.find({ vendorId, day: { $gte: sinceDay } }).lean();
  const byDay = new Map<string, { day: string; costUsd: number; calls: number; failures: number; units: Record<string, number> }>();
  const byOrg = new Map<string, { organizationId: string; costUsd: number; units: Record<string, number> }>();
  for (const r of rows) {
    const d = byDay.get(r.day) || { day: r.day, costUsd: 0, calls: 0, failures: 0, units: {} };
    d.costUsd += r.costUsd || 0;
    d.calls += r.calls || 0;
    d.failures += r.failures || 0;
    addInto(d.units, r.units as Record<string, number>);
    byDay.set(r.day, d);
    const o = byOrg.get(r.organizationId) || { organizationId: r.organizationId, costUsd: 0, units: {} };
    o.costUsd += r.costUsd || 0;
    addInto(o.units, r.units as Record<string, number>);
    byOrg.set(r.organizationId, o);
  }
  const round = (n: number) => Math.round(n * 100) / 100;
  return {
    days: [...byDay.values()].sort((a, b) => a.day.localeCompare(b.day)).map((d) => ({ ...d, costUsd: round(d.costUsd) })),
    topOrganizations: [...byOrg.values()]
      .sort((a, b) => b.costUsd - a.costUsd)
      .slice(0, 10)
      .map((o) => ({ ...o, costUsd: round(o.costUsd) })),
  };
}

/** Straight-line forecast of the month's spend from the spend so far. */
export function forecastMonthSpend(spentUsd: number, now = new Date()) {
  const daysInMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0)).getUTCDate();
  const elapsed = Math.max(1, now.getUTCDate() - 1 + now.getUTCHours() / 24);
  return Math.round((spentUsd / elapsed) * daysInMonth * 100) / 100;
}
