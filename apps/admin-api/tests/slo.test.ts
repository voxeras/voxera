import crypto from 'crypto';
import request from 'supertest';
import { SloReportModel } from '@voxera/db/models/slo-report.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { loadStaffAuthConfig, signStaffAccessToken } from '@voxera/staff-auth';
import {
  availabilityFromChecks,
  freshnessFromMessages,
  latencyFromHistogram,
  jobSuccessFromMetrics,
  monthRange,
  onTimeFromPosts,
  percentile,
  previousMonth,
  sloCsv,
  successFromAttempts,
  sumMetricsInRange,
} from '../src/modules/slo/compute';
import { SloReporter, SloService, type SloReport } from '../src/modules/slo/slo.service';
import { createAdminApp } from '../src/app';
import { QueueService } from '../src/modules/queues/queue.service';
import { HealthService } from '../src/modules/health/health.service';

const at = (iso: string) => new Date(iso);

describe('SLO maths', () => {
  it('parses months and finds the previous one across a year boundary', () => {
    expect(monthRange('2026-11')).toEqual({ from: at('2026-11-01T00:00:00Z'), to: at('2026-12-01T00:00:00Z') });
    expect(previousMonth(at('2027-01-01T00:30:00Z'))).toBe('2026-12');
    expect(() => monthRange('2026-13')).toThrow();
  });

  it('takes the nearest-rank percentile', () => {
    expect(percentile([], 95)).toBeNull();
    expect(percentile([5, 1, 3, 2, 4], 95)).toBe(5);
    expect(percentile(Array.from({ length: 100 }, (_, i) => i + 1), 95)).toBe(95);
  });

  it('counts a minute as down if the API or the web app was in outage, and degraded as up', () => {
    const range = monthRange('2026-11');
    const checks = [];
    for (let i = 0; i < 1000; i++) {
      const checkedAt = new Date(range.from.getTime() + i * 60_000);
      checks.push({ component: 'api', state: i === 3 ? 'outage' : i === 4 ? 'degraded' : 'operational', checkedAt });
      checks.push({ component: 'web', state: i === 7 ? 'outage' : 'operational', checkedAt });
    }
    const r = availabilityFromChecks(checks, range, at('2026-11-01T16:40:00Z'));
    expect(r.sample).toBe(1000);
    expect(r.value).toBe(99.8);
    expect(r.status).toBe('missed');
    expect(r.budgetUsedPct).toBe(200);
    expect(r.note).toBeUndefined();
  });

  it('flags gaps in monitor coverage instead of counting them as uptime', () => {
    const range = monthRange('2026-11');
    const checks = ['api', 'web'].map((component) => ({ component, state: 'operational', checkedAt: range.from }));
    const r = availabilityFromChecks(checks, range, at('2026-11-02T00:00:00Z'));
    expect(r.status).toBe('met');
    expect(r.note).toMatch(/coverage/);
  });

  it('grades publishing on time within 5 minutes', () => {
    const s = at('2026-11-05T10:00:00Z');
    const posts = [
      { scheduledAtUtc: s, publishedAt: new Date(s.getTime() + 60_000) },
      { scheduledAtUtc: s, publishedAt: new Date(s.getTime() + 5 * 60_000) },
      { scheduledAtUtc: s, publishedAt: new Date(s.getTime() + 6 * 60_000) },
      { scheduledAtUtc: s, publishedAt: null },
    ];
    const r = onTimeFromPosts(posts);
    expect(r.sample).toBe(3);
    expect(r.value).toBeCloseTo(66.667, 2);
  });

  it('only counts internal failures against publishing success', () => {
    const r = successFromAttempts([
      { status: 'published' },
      { status: 'failed', errorCategory: 'credential' },
      { status: 'failed', errorCategory: 'provider_rejected' },
      { status: 'failed', errorCategory: 'internal' },
      { status: 'queued' },
    ]);
    expect(r.sample).toBe(4);
    expect(r.value).toBe(75);
  });

  it('measures inbox lag p95 and ignores negative clock skew', () => {
    const sent = at('2026-11-05T10:00:00Z');
    const msgs = Array.from({ length: 20 }, (_, i) => ({ sentAt: sent, createdAt: new Date(sent.getTime() + (i + 1) * 1000) }));
    msgs.push({ sentAt: sent, createdAt: new Date(sent.getTime() - 5000) });
    const r = freshnessFromMessages(msgs);
    expect(r.value).toBe(19_000);
    expect(r.status).toBe('met');
  });

  it('sums BullMQ minute metrics inside the month only', () => {
    const range = monthRange('2026-11');
    const lastMinute = at('2026-12-01T00:02:00Z').getTime();
    // newest first: 00:02, 00:01, 00:00 (December), then 23:59, 23:58 (November)
    const r = sumMetricsInRange({ meta: { prevTS: lastMinute + 15_000 }, data: [1, 1, 1, 4, 6] }, range);
    expect(r).toEqual({ total: 10, covered: false });
    expect(jobSuccessFromMetrics(995, 5, true).status).toBe('met');
    expect(jobSuccessFromMetrics(0, 0, true).status).toBe('no_data');
  });

  it('reads p95 from a latency histogram, pessimistically', () => {
    const bounds = [100, 200, 500];
    expect(latencyFromHistogram(bounds, [90, 6, 4, 0])).toMatchObject({ value: 200, status: 'met', sample: 100 });
    expect(latencyFromHistogram(bounds, [50, 10, 30, 10])).toMatchObject({ value: 500, status: 'missed' });
    expect(latencyFromHistogram(bounds, [0, 0, 0, 0]).status).toBe('no_data');
  });

  it('writes one CSV row per SLO', () => {
    const csv = sloCsv('2026-11', [successFromAttempts([{ status: 'published' }])]);
    expect(csv.split('\n')[1]).toBe('2026-11,Publishing success,99.9,%,100,met,1,0,');
  });
});

describe('monthly SLO reporter', () => {
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };
  const report: SloReport = {
    month: '2026-11',
    from: at('2026-11-01T00:00:00Z'),
    to: at('2026-12-01T00:00:00Z'),
    partial: false,
    computedAt: at('2026-12-01T00:10:00Z'),
    results: [successFromAttempts([{ status: 'published' }]), successFromAttempts([])],
  };

  beforeEach(() => jest.restoreAllMocks());

  it('does nothing when last month is already saved', async () => {
    jest.spyOn(SloReportModel, 'exists').mockResolvedValue({ _id: 'x' } as never);
    const slo = { save: jest.fn() };
    const r = new SloReporter({ slo: slo as never, redis: { set: jest.fn() } as never, logger });
    expect(await r.runOnce(at('2026-12-01T00:10:00Z'))).toBeNull();
    expect(slo.save).not.toHaveBeenCalled();
  });

  it('saves last month and posts a summary to Slack', async () => {
    jest.spyOn(SloReportModel, 'exists').mockResolvedValue(null as never);
    const slo = { save: jest.fn().mockResolvedValue(report) };
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const r = new SloReporter({ slo: slo as never, redis: { set: jest.fn().mockResolvedValue('OK') } as never, logger, alertWebhookUrl: 'https://hooks.slack.test/x', adminUrl: 'https://admin.voxera.test', fetchImpl: fetchImpl as never });
    await r.runOnce(at('2026-12-01T00:10:00Z'));
    expect(slo.save).toHaveBeenCalledWith('2026-11', expect.any(Date));
    const text = JSON.parse(fetchImpl.mock.calls[0][1].body).text as string;
    expect(text).toContain('*SLO report for 2026-11*');
    expect(text).toContain('✅ Publishing success: 100% (target 99.9%)');
    expect(text).toContain('⚪ Publishing success: no data');
    expect(text).toContain('https://admin.voxera.test/slos');
  });
});

describe('SLO routes', () => {
  const env = { NODE_ENV: 'test', STAFF_JWT_SECRET: 's'.repeat(40), STAFF_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex') } as NodeJS.ProcessEnv;
  const auth = loadStaffAuthConfig('admin', env);
  const queues = new QueueService(() => ({}) as never);
  const slo = new SloService(queues);
  const app = createAdminApp({ staffAuth: auth, webOrigin: 'http://x', queues, health: new HealthService(null, []), slo });
  const token = (roles: string[]) => signStaffAccessToken({ id: '64b0000000000000000000ee', email: 'eng@voxera.io', name: 'Eng', roles: roles as never }, auth);

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(StaffAuditLogModel, 'create').mockResolvedValue({} as never);
  });

  const asRole = (roles: string[]) =>
    jest.spyOn(StaffUserModel, 'findById').mockImplementation((() => ({ select: () => ({ lean: () => Promise.resolve({ status: 'active', roles }) }) })) as never);

  it('returns a month report to engineers', async () => {
    asRole(['engineer']);
    jest.spyOn(slo, 'compute').mockResolvedValue({ ...successFromAttempts([]), month: '2026-11', results: [] } as never);
    const res = await request(app).get('/api/slo/report?month=2026-11').set('Authorization', `Bearer ${token(['engineer'])}`).expect(200);
    expect(res.body.data.month).toBe('2026-11');
    expect(slo.compute).toHaveBeenCalledWith('2026-11');
  });

  it('rejects a bad month and keeps finance out', async () => {
    asRole(['engineer']);
    await request(app).get('/api/slo/report?month=2026-1').set('Authorization', `Bearer ${token(['engineer'])}`).expect(400);
    asRole(['finance']);
    await request(app).get('/api/slo/report?month=2026-11').set('Authorization', `Bearer ${token(['finance'])}`).expect(403);
  });

  it('refuses to save the current month', async () => {
    asRole(['engineer']);
    const month = new Date().toISOString().slice(0, 7);
    await request(app).post(`/api/slo/saved/${month}`).set('Authorization', `Bearer ${token(['engineer'])}`).expect(400);
  });
});
