import crypto from 'crypto';
import request from 'supertest';
import { supportDueDates } from '@voxera/constants';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { SupportTicketModel } from '@voxera/db/models/support-ticket.model';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { loadStaffAuthConfig, signStaffAccessToken } from '@voxera/staff-auth';
import { createOpsApp } from '../src/app';
import { buildSlaReport, checkSlaBreaches, slaReportCsv, slaState } from '../src/modules/tickets/sla';

const env = { NODE_ENV: 'test', STAFF_JWT_SECRET: 's'.repeat(40), STAFF_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex') } as NodeJS.ProcessEnv;
const auth = loadStaffAuthConfig('ops', env);
const app = createOpsApp({ staffAuth: auth, webOrigin: 'http://localhost:3200' });
const ORG = '64b0000000000000000000bb';
const HOUR = 3_600_000;
let account: { status: string; roles: string[] } | null = null;
const as = (roles: string[]) => (
  (account = { status: 'active', roles }),
  { Authorization: `Bearer ${signStaffAccessToken({ id: '64b0000000000000000000aa', email: 'ops@voxera.io', name: 'Ops', roles: roles as never }, auth)}` }
);
const lean = <T>(v: T) => ({ select: () => ({ lean: async () => v }), lean: async () => v, sort: () => ({ select: () => ({ lean: async () => v }) }) });

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(StaffAuditLogModel, 'create').mockResolvedValue({} as never);
  jest.spyOn(StaffUserModel, 'findById').mockImplementation((() => ({ select: () => ({ lean: () => Promise.resolve(account) }) })) as never);
});

describe('support SLA targets', () => {
  const opened = new Date('2026-11-01T10:00:00Z');

  it('gives Enterprise urgent tickets a 1-hour first reply and Free tickets days', () => {
    expect(supportDueDates('premium', 'urgent', opened).firstResponseDueAt.toISOString()).toBe('2026-11-01T11:00:00.000Z');
    expect(supportDueDates('community', 'normal', opened).firstResponseDueAt.toISOString()).toBe('2026-11-04T10:00:00.000Z');
  });

  it('reads on track, at risk, breached, met and missed', () => {
    const t = { status: 'open', createdAt: opened, firstResponseDueAt: new Date(opened.getTime() + 8 * HOUR), resolutionDueAt: new Date(opened.getTime() + 72 * HOUR) } as never;
    expect(slaState(t, new Date(opened.getTime() + HOUR))).toMatchObject({ firstResponse: 'on_track', worst: 'on_track' });
    expect(slaState(t, new Date(opened.getTime() + 7.5 * HOUR))).toMatchObject({ firstResponse: 'at_risk', worst: 'at_risk' });
    expect(slaState(t, new Date(opened.getTime() + 9 * HOUR))).toMatchObject({ firstResponse: 'breached', worst: 'breached' });
    const answered = { ...(t as object), firstRespondedAt: new Date(opened.getTime() + 2 * HOUR), status: 'resolved', resolvedAt: new Date(opened.getTime() + 80 * HOUR) } as never;
    expect(slaState(answered)).toMatchObject({ firstResponse: 'met', resolution: 'missed', nextDueAt: null });
  });
});

describe('tickets with SLAs', () => {
  it('starts an Enterprise customer’s ticket at high priority with Premium targets', async () => {
    jest.spyOn(OrganizationModel, 'exists').mockResolvedValue({ _id: ORG } as never);
    jest.spyOn(SubscriptionModel, 'findOne').mockReturnValue(lean({ planId: 'plan_enterprise', status: 'active' }) as never);
    jest.spyOn(SupportTicketModel, 'findOne').mockReturnValue(lean({ number: 1041 }) as never);
    const create = jest.spyOn(SupportTicketModel, 'create').mockImplementation((async (doc: any) => ({ _id: 't1', ...doc })) as never);
    const before = Date.now();
    await request(app).post('/api/tickets').set(as(['support'])).send({ subject: 'Publishing down', organizationId: ORG }).expect(201);
    const doc = (create.mock.calls[0] as any)[0];
    expect(doc).toMatchObject({ priority: 'high', planSlug: 'enterprise', supportTier: 'premium', tierRank: 0, number: 1042 });
    expect(doc.firstResponseDueAt.getTime() - before).toBeGreaterThanOrEqual(4 * HOUR - 1000);
    expect(doc.firstResponseDueAt.getTime() - before).toBeLessThanOrEqual(4 * HOUR + 1000);
    expect(doc.nextDueAt).toEqual(doc.firstResponseDueAt);
  });

  it('logging a reply to the customer stops the first-reply clock; sales can only add notes', async () => {
    const ticket: any = {
      status: 'open',
      createdAt: new Date(),
      firstResponseDueAt: new Date(Date.now() + HOUR),
      resolutionDueAt: new Date(Date.now() + 10 * HOUR),
      entries: [],
      set(k: string, v: unknown) {
        this[k] = v;
      },
      save: jest.fn().mockResolvedValue(undefined),
    };
    jest.spyOn(SupportTicketModel, 'findById').mockResolvedValue(ticket as never);
    await request(app).post('/api/tickets/64b0000000000000000000cc/comments').set(as(['sales'])).send({ body: 'We replied', reply: true }).expect(400);
    await request(app).post('/api/tickets/64b0000000000000000000cc/comments').set(as(['support'])).send({ body: 'Looking into it now', reply: true }).expect(201);
    expect(ticket.firstRespondedAt).toBeInstanceOf(Date);
    expect(ticket.entries[0]).toMatchObject({ kind: 'reply' });
    expect(ticket.nextDueAt).toEqual(ticket.resolutionDueAt);
  });

  it('serves the monthly report as CSV and neutralises spreadsheet formulas', async () => {
    jest.spyOn(SupportTicketModel, 'find').mockReturnValue(lean([]) as never);
    jest.spyOn(OrganizationModel, 'find').mockReturnValue(lean([]) as never);
    const res = await request(app).get('/api/tickets/sla-report?month=2026-10&format=csv').set(as(['finance'])).expect(200);
    expect(res.headers['content-type']).toContain('text/csv');
    expect(res.headers['content-disposition']).toContain('sla-report-2026-10.csv');
    const csv = slaReportCsv({ month: '2026-10', generatedAt: '', rows: [{ organizationId: 'o', organizationName: '=HYPERLINK("x")', tier: 'Premium', tickets: 1, firstResponse: { met: 1, missed: 0, pending: 0, medianHours: 1 }, resolution: { met: 1, missed: 0, pending: 0, medianHours: 2 }, compliancePercent: 100, targetPercent: 95, passed: true, breaches: [] }] });
    expect(csv.split('\n')[1]).toContain(`"'=HYPERLINK(""x"")"`);
  });
});

describe('breach check and monthly report', () => {
  it('claims each breach once and sends one Slack message for the run', async () => {
    const find = jest.spyOn(SupportTicketModel, 'findOneAndUpdate');
    find
      .mockReturnValueOnce({ lean: async () => ({ number: 1050, subject: 'Login loop', supportTier: 'premium', priority: 'urgent', assigneeEmail: 'asha@voxera.io' }) } as never)
      .mockReturnValueOnce({ lean: async () => null } as never)
      .mockReturnValueOnce({ lean: async () => null } as never);
    const notify = jest.fn().mockResolvedValue(true);
    expect(await checkSlaBreaches(new Date(), notify)).toEqual({ breached: 1 });
    expect(notify).toHaveBeenCalledTimes(1);
    expect(notify.mock.calls[0][0]).toContain('#1050 Login loop (Premium, urgent): first reply target missed, assigned to asha@voxera.io');
    expect((find.mock.calls[0][0] as any).firstResponseBreachedAt).toBeNull();
  });

  it('reports met and missed targets per customer against the tier’s pass mark', async () => {
    const at = (h: number) => new Date(Date.UTC(2026, 9, 5, 10) + h * HOUR);
    const tickets = [
      { number: 1, subject: 'A', priority: 'high', organizationId: ORG, supportTier: 'premium', status: 'resolved', createdAt: at(0), firstRespondedAt: at(1), resolvedAt: at(10), firstResponseDueAt: at(4), resolutionDueAt: at(24) },
      { number: 2, subject: 'B', priority: 'high', organizationId: ORG, supportTier: 'premium', status: 'resolved', createdAt: at(0), firstRespondedAt: at(6), resolvedAt: at(20), firstResponseDueAt: at(4), resolutionDueAt: at(24) },
      { number: 3, subject: 'C', priority: 'high', organizationId: ORG, supportTier: 'premium', status: 'open', createdAt: at(0), firstResponseDueAt: at(4000), resolutionDueAt: at(5000) },
    ];
    jest.spyOn(SupportTicketModel, 'find').mockReturnValue(lean(tickets) as never);
    jest.spyOn(OrganizationModel, 'find').mockReturnValue(lean([{ _id: ORG, name: 'Acme' }]) as never);
    const report = await buildSlaReport('2026-10', {}, at(100));
    expect(report.rows[0]).toMatchObject({
      organizationName: 'Acme',
      tier: 'Premium',
      tickets: 3,
      firstResponse: { met: 1, missed: 1, pending: 1, medianHours: 3.5 },
      resolution: { met: 2, missed: 0, pending: 1, medianHours: 15 },
      compliancePercent: 50,
      targetPercent: 95,
      passed: false,
      breaches: [{ number: 2, target: 'first reply' }],
    });
  });
});
