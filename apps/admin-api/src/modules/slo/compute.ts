/**
 * Service level objectives from docs/compliance/slos.md, and the pure maths that grades a
 * month against them. Data gathering lives in slo.service.ts so this stays easy to test.
 */

export type SloId = 'availability' | 'api_latency' | 'publishing_on_time' | 'publishing_success' | 'inbox_freshness' | 'job_success';

export interface SloDefinition {
  id: SloId;
  name: string;
  /** What is measured, in plain words, shown next to the result. */
  measure: string;
  /** 'min' = the value must be at least the target (a percentage); 'max' = at most (milliseconds). */
  direction: 'min' | 'max';
  target: number;
  unit: '%' | 'ms';
}

export const SLOS: SloDefinition[] = [
  { id: 'availability', name: 'Web app and API availability', measure: 'Minutes where the monitor found both the API and the web app up', direction: 'min', target: 99.9, unit: '%' },
  { id: 'api_latency', name: 'API latency (p95)', measure: 'p95 of API request durations (uploads, exports and health checks excluded)', direction: 'max', target: 500, unit: 'ms' },
  { id: 'publishing_on_time', name: 'Publishing on time', measure: 'Scheduled posts published within 5 minutes of their time (network-side failures excluded)', direction: 'min', target: 99.5, unit: '%' },
  { id: 'publishing_success', name: 'Publishing success', measure: 'Publish attempts that did not end in an internal error', direction: 'min', target: 99.9, unit: '%' },
  { id: 'inbox_freshness', name: 'Inbox freshness (p95)', measure: 'p95 time from a message being sent on the network to it being stored', direction: 'max', target: 120_000, unit: 'ms' },
  { id: 'job_success', name: 'Background jobs', measure: 'Job runs that completed rather than failed (all queues)', direction: 'min', target: 99.5, unit: '%' },
];

/** Error categories that are Voxera's fault. Everything else (expired tokens, network rejections, rate limits) is shown to the customer. */
export const INTERNAL_ERROR_CATEGORIES = ['internal', 'unknown'];

/** Posts later than this after their scheduled time count as late. */
export const ON_TIME_MS = 5 * 60_000;

export type SloStatus = 'met' | 'missed' | 'no_data';

export interface SloResult {
  id: SloId;
  name: string;
  measure: string;
  target: number;
  unit: '%' | 'ms';
  direction: 'min' | 'max';
  value: number | null;
  status: SloStatus;
  /** How many data points the value is based on. */
  sample: number;
  /** For percentage SLOs: the share of the month's error budget used (100 = all of it). */
  budgetUsedPct: number | null;
  note?: string;
}

/** "2026-11" → the month's start and end in UTC (end exclusive). */
export function monthRange(month: string): { from: Date; to: Date } {
  const m = /^(\d{4})-(\d{2})$/.exec(month);
  if (!m) throw new Error(`Invalid month '${month}', expected YYYY-MM`);
  const year = Number(m[1]);
  const mon = Number(m[2]) - 1;
  if (mon < 0 || mon > 11) throw new Error(`Invalid month '${month}', expected YYYY-MM`);
  return { from: new Date(Date.UTC(year, mon, 1)), to: new Date(Date.UTC(year, mon + 1, 1)) };
}

export function monthOf(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function previousMonth(date: Date): string {
  return monthOf(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() - 1, 1)));
}

/** Nearest-rank percentile; null for an empty list. */
export function percentile(values: number[], p: number): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const rank = Math.ceil((p / 100) * sorted.length);
  return sorted[Math.min(sorted.length, Math.max(1, rank)) - 1]!;
}

const round = (n: number, places: number) => Math.round(n * 10 ** places) / 10 ** places;

/** Percentage SLO from good / total. */
export function ratioResult(def: SloDefinition, good: number, total: number, note?: string): SloResult {
  if (total <= 0) return { ...base(def), value: null, status: 'no_data', sample: 0, budgetUsedPct: null, note };
  const pct = (good / total) * 100;
  const allowedBad = (1 - def.target / 100) * total;
  const bad = total - good;
  const budgetUsedPct = allowedBad > 0 ? round((bad / allowedBad) * 100, 1) : bad > 0 ? 100 : 0;
  return { ...base(def), value: round(pct, 3), status: pct >= def.target ? 'met' : 'missed', sample: total, budgetUsedPct, note };
}

/** Latency SLO from a list of durations (ms), graded on p95. */
export function latencyResult(def: SloDefinition, durationsMs: number[], note?: string): SloResult {
  const p95 = percentile(durationsMs, 95);
  if (p95 === null) return { ...base(def), value: null, status: 'no_data', sample: 0, budgetUsedPct: null, note };
  return { ...base(def), value: Math.round(p95), status: p95 <= def.target ? 'met' : 'missed', sample: durationsMs.length, budgetUsedPct: null, note };
}

function base(def: SloDefinition) {
  return { id: def.id, name: def.name, measure: def.measure, target: def.target, unit: def.unit, direction: def.direction };
}

export const sloDef = (id: SloId) => SLOS.find((s) => s.id === id)!;

/**
 * Availability from per-minute checks of `api` and `web`. A minute is down if either was
 * in outage (degraded still counts as up). Minutes with no check at all are left out and
 * reported as coverage, so a stopped monitor is visible instead of looking like uptime.
 */
export function availabilityFromChecks(
  checks: { component: string; state: string; checkedAt: Date }[],
  range: { from: Date; to: Date },
  now = new Date()
): SloResult {
  const minutes = new Map<number, { api?: string; web?: string }>();
  for (const c of checks) {
    if (c.component !== 'api' && c.component !== 'web') continue;
    const minute = Math.floor(c.checkedAt.getTime() / 60_000);
    const slot = minutes.get(minute) || {};
    slot[c.component] = c.state;
    minutes.set(minute, slot);
  }
  let total = 0;
  let up = 0;
  for (const slot of minutes.values()) {
    if (!slot.api || !slot.web) continue;
    total += 1;
    if (slot.api !== 'outage' && slot.web !== 'outage') up += 1;
  }
  const end = Math.min(range.to.getTime(), now.getTime());
  const expected = Math.max(0, Math.floor((end - range.from.getTime()) / 60_000));
  const coverage = expected ? round((total / expected) * 100, 1) : 0;
  const note = expected && coverage < 99 ? `Monitor coverage ${coverage}% of minutes; missing minutes are not counted` : undefined;
  return ratioResult(sloDef('availability'), up, total, note);
}

/** On-time: of published scheduled posts, how many went out within 5 minutes. */
export function onTimeFromPosts(posts: { scheduledAtUtc: Date; publishedAt: Date | null }[]): SloResult {
  const done = posts.filter((p) => p.publishedAt);
  const onTime = done.filter((p) => p.publishedAt!.getTime() - p.scheduledAtUtc.getTime() <= ON_TIME_MS).length;
  return ratioResult(sloDef('publishing_on_time'), onTime, done.length);
}

/** Success: attempts that finished, minus those that failed for an internal reason. */
export function successFromAttempts(attempts: { status: string; errorCategory?: string | null }[]): SloResult {
  const finished = attempts.filter((a) => ['published', 'partial_success', 'failed'].includes(a.status));
  const internal = finished.filter((a) => a.status === 'failed' && INTERNAL_ERROR_CATEGORIES.includes(a.errorCategory || 'unknown')).length;
  return ratioResult(sloDef('publishing_success'), finished.length - internal, finished.length);
}

/** Inbox lag: stored (createdAt) minus sent on the network (sentAt), ignoring clock skew below zero. */
export function freshnessFromMessages(messages: { sentAt: Date; createdAt: Date }[]): SloResult {
  const lags = messages.map((m) => Math.max(0, m.createdAt.getTime() - m.sentAt.getTime()));
  return latencyResult(sloDef('inbox_freshness'), lags, 'Includes messages imported by backfill or polling, which raise the p95');
}

/**
 * Sum BullMQ per-minute metrics inside [from, to). `data[0]` is the most recent minute,
 * which ends at `meta.prevTS`; each next entry is one minute earlier.
 */
export function sumMetricsInRange(metrics: { meta: { prevTS: number }; data: number[] }, range: { from: Date; to: Date }): { total: number; covered: boolean } {
  const lastMinute = Math.floor(metrics.meta.prevTS / 60_000) * 60_000;
  let total = 0;
  for (let i = 0; i < metrics.data.length; i += 1) {
    const t = lastMinute - i * 60_000;
    if (t < range.from.getTime()) break;
    if (t < range.to.getTime()) total += Number(metrics.data[i]) || 0;
  }
  const oldest = lastMinute - (metrics.data.length - 1) * 60_000;
  return { total, covered: metrics.data.length === 0 || oldest <= range.from.getTime() };
}

export function jobSuccessFromMetrics(completed: number, failed: number, fullyCovered: boolean): SloResult {
  const note = fullyCovered ? undefined : 'Job metrics don’t cover the whole month (they started later or the retention ran out)';
  return ratioResult(sloDef('job_success'), completed, completed + failed, note);
}

/**
 * p95 from a latency histogram: the upper bound of the bucket where 95% of requests are
 * reached (so it's slightly pessimistic). The overflow bucket reports the last bound.
 */
export function latencyFromHistogram(bounds: readonly number[], counts: number[]): SloResult {
  const def = sloDef('api_latency');
  const total = counts.reduce((a, b) => a + b, 0);
  if (!total) return { ...base(def), value: null, status: 'no_data', sample: 0, budgetUsedPct: null };
  const need = Math.ceil(total * 0.95);
  let seen = 0;
  let p95 = bounds[bounds.length - 1]!;
  let overflow = true;
  for (let i = 0; i < counts.length; i++) {
    seen += counts[i]!;
    if (seen >= need) {
      overflow = i >= bounds.length;
      p95 = bounds[Math.min(i, bounds.length - 1)]!;
      break;
    }
  }
  const note = overflow ? `Over ${p95} ms (slowest bucket)` : `Within the ${p95} ms bucket`;
  return { ...base(def), value: p95, status: !overflow && p95 <= def.target ? 'met' : 'missed', sample: total, budgetUsedPct: null, note };
}

/** CSV with one row per SLO. */
export function sloCsv(month: string, results: SloResult[]): string {
  const esc = (v: unknown) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const rows = [['month', 'slo', 'target', 'unit', 'value', 'status', 'sample', 'budget_used_pct', 'note']];
  for (const r of results) rows.push([month, r.name, String(r.target), r.unit, r.value === null ? '' : String(r.value), r.status, String(r.sample), r.budgetUsedPct === null ? '' : String(r.budgetUsedPct), r.note || '']);
  return rows.map((row) => row.map(esc).join(',')).join('\n') + '\n';
}
