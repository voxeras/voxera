import type Redis from 'ioredis';
import { ServiceCheckModel } from '@voxera/db/models/service-check.model';
import { PublicationModel } from '@voxera/db/models/publication.model';
import { PublicationAttemptModel } from '@voxera/db/models/publication-attempt.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { SloReportModel } from '@voxera/db/models/slo-report.model';
import { ApiLatencyModel, bucketCounts, LATENCY_BUCKETS_MS } from '@voxera/db/models/api-latency.model';
import type { QueueService } from '../queues/queue.service';
import {
  availabilityFromChecks,
  freshnessFromMessages,
  jobSuccessFromMetrics,
  latencyFromHistogram,
  latencyResult,
  monthRange,
  onTimeFromPosts,
  previousMonth,
  sloDef,
  successFromAttempts,
  type SloResult,
} from './compute';

/** Upper bound on inbox messages read for the p95, so a huge month can't exhaust memory. */
const MAX_MESSAGES = 200_000;

type Log = { info: (o: unknown, m?: string) => void; warn: (o: unknown, m?: string) => void; error: (o: unknown, m?: string) => void };

export interface SloReport {
  month: string;
  from: Date;
  to: Date;
  partial: boolean;
  computedAt: Date;
  results: SloResult[];
}

/** Request histogram when the API has recorded any; otherwise the monitor's health probe. */
function apiLatency(histograms: { counts?: Record<string, number> }[], probeMs: number[]): SloResult {
  const totals = Array(LATENCY_BUCKETS_MS.length + 1).fill(0) as number[];
  for (const h of histograms) bucketCounts(h.counts).forEach((n, i) => (totals[i] += n));
  if (totals.some((n) => n > 0)) return latencyFromHistogram(LATENCY_BUCKETS_MS, totals);
  return latencyResult(sloDef('api_latency'), probeMs, 'No request timings recorded yet; using the monitor’s health probe');
}

/** Grades a calendar month (UTC) against the SLOs, from data Voxera already stores. */
export class SloService {
  constructor(private readonly queues: Pick<QueueService, 'jobMetrics'>) {}

  async compute(month: string, now = new Date()): Promise<SloReport> {
    const range = monthRange(month);
    const window = { $gte: range.from, $lt: range.to };

    const [checks, apiLatencies, histograms, posts, attempts, lags, jobs] = await Promise.all([
      ServiceCheckModel.find({ component: { $in: ['api', 'web'] }, checkedAt: window }, { component: 1, state: 1, checkedAt: 1, _id: 0 }).lean(),
      ServiceCheckModel.find({ component: 'api', checkedAt: window, latencyMs: { $ne: null } }, { latencyMs: 1, _id: 0 }).lean(),
      ApiLatencyModel.find({ service: 'api', hour: window }, { counts: 1, _id: 0 }).lean(),
      PublicationModel.find({ status: 'published', scheduledAtUtc: window, publishedAt: { $ne: null } }, { scheduledAtUtc: 1, publishedAt: 1, _id: 0 }).lean(),
      PublicationAttemptModel.find({ queuedAt: window, status: { $in: ['published', 'partial_success', 'failed'] } }, { status: 1, errorCategory: 1, _id: 0 }).lean(),
      SocialMessageModel.find({ direction: 'incoming', sentAt: window }, { sentAt: 1, createdAt: 1, _id: 0 }).limit(MAX_MESSAGES).lean(),
      this.queues.jobMetrics(range).catch(() => null),
    ]);

    const results: SloResult[] = [
      availabilityFromChecks(checks as any, range, now),
      apiLatency(histograms as any, apiLatencies.map((c: any) => c.latencyMs as number)),
      onTimeFromPosts(posts as any),
      successFromAttempts(attempts as any),
      freshnessFromMessages(lags as any),
      jobs
        ? jobSuccessFromMetrics(jobs.completed, jobs.failed, jobs.covered)
        : { ...jobSuccessFromMetrics(0, 0, true), note: 'Job queue unreachable' },
    ];
    if (lags.length >= MAX_MESSAGES) {
      const fresh = results.find((r) => r.id === 'inbox_freshness')!;
      fresh.note = `Based on the first ${MAX_MESSAGES.toLocaleString('en')} messages of the month`;
    }
    return { month, from: range.from, to: range.to, partial: now < range.to, computedAt: now, results };
  }

  async saved(limit = 12) {
    return SloReportModel.find().sort({ month: -1 }).limit(limit).lean();
  }

  /** Compute and store a finished month. Replaces an earlier save of the same month. */
  async save(month: string, now = new Date()): Promise<SloReport> {
    const report = await this.compute(month, now);
    const metCount = report.results.filter((r) => r.status === 'met').length;
    const missedCount = report.results.filter((r) => r.status === 'missed').length;
    await SloReportModel.updateOne(
      { month },
      { $set: { results: report.results, metCount, missedCount, computedAt: now } },
      { upsert: true }
    );
    return report;
  }
}

const LOCK_KEY = 'voxera:slo-report:lock';

/**
 * Checks every hour whether last month's SLO report exists; on the 1st (or the first run
 * after it) it computes, saves and posts a summary to Slack. A Redis lock keeps it to one
 * admin-api instance.
 */
export class SloReporter {
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly deps: {
      slo: SloService;
      redis: Pick<Redis, 'set'>;
      alertWebhookUrl?: string;
      adminUrl?: string;
      logger: Log;
      fetchImpl?: typeof fetch;
    }
  ) {}

  start(intervalMs = 60 * 60_000) {
    const tick = () => this.runOnce().catch((err) => this.deps.logger.error({ err }, 'SLO report round failed'));
    tick();
    this.timer = setInterval(tick, intervalMs);
    this.timer.unref();
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
  }

  async runOnce(now = new Date()): Promise<SloReport | null> {
    const month = previousMonth(now);
    if (await SloReportModel.exists({ month })) return null;
    const got = await this.deps.redis.set(LOCK_KEY, String(process.pid), 'PX', 10 * 60_000, 'NX');
    if (!got) return null;
    const report = await this.deps.slo.save(month, now);
    this.deps.logger.info({ month, results: report.results.map((r) => [r.id, r.status]) }, 'Saved monthly SLO report');
    await this.notify(report);
    return report;
  }

  private async notify(report: SloReport) {
    if (!this.deps.alertWebhookUrl) return;
    const icon = { met: '✅', missed: '🔴', no_data: '⚪' } as const;
    const fmt = (r: SloResult) =>
      r.value === null ? 'no data' : r.unit === 'ms' ? `${r.value} ms (target ≤ ${r.target} ms)` : `${r.value}% (target ${r.target}%)`;
    const lines = [
      `*SLO report for ${report.month}*`,
      ...report.results.map((r) => `${icon[r.status]} ${r.name}: ${fmt(r)}`),
      this.deps.adminUrl ? `<${this.deps.adminUrl}/slos|Open in the admin console>` : '',
    ].filter(Boolean);
    try {
      const res = await (this.deps.fetchImpl || fetch)(this.deps.alertWebhookUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: lines.join('\n') }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok) this.deps.logger.error({ status: res.status }, 'Alert webhook rejected the SLO report');
    } catch (err) {
      this.deps.logger.error({ err }, 'Alert webhook unreachable');
    }
  }
}
