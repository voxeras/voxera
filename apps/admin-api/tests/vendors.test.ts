import crypto from 'crypto';
import request from 'supertest';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { VendorConfigModel } from '@voxera/db/models/vendor-config.model';
import { VendorInvoiceModel } from '@voxera/db/models/vendor-invoice.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { VendorScoreModel } from '@voxera/db/models/vendor-score.model';
import { decryptVendorKeys } from '@voxera/db';
import { loadStaffAuthConfig, signStaffAccessToken } from '@voxera/staff-auth';
import { createAdminApp } from '../src/app';
import { QueueService } from '../src/modules/queues/queue.service';
import { HealthService } from '../src/modules/health/health.service';
import { VendorService } from '../src/modules/vendors/vendor.service';

const env = { NODE_ENV: 'test', STAFF_JWT_SECRET: 's'.repeat(40), STAFF_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex') } as NodeJS.ProcessEnv;
const adminAuth = loadStaffAuthConfig('admin', env);
const publish = jest.fn().mockResolvedValue(undefined);
const app = createAdminApp({
  staffAuth: adminAuth,
  webOrigin: 'http://localhost:3100',
  queues: new QueueService(() => ({}) as never),
  health: new HealthService(null, []),
  publishVendorChange: publish,
});

let account: { status: string; roles: string[] } | null = null;
const token = (roles: string[], id = '64b000000000000000000001') => {
  account = { status: 'active', roles };
  return signStaffAccessToken({ id, email: `${roles[0]}@voxera.io`, name: 'S', roles: roles as never }, adminAuth);
};
const lean = <T>(v: T) => ({ lean: async () => v, select: () => ({ lean: async () => v }) });

/** A config document the service can mutate and save. */
function configDoc(over: Record<string, unknown> = {}) {
  const doc: any = {
    vendorId: 'yelp',
    enabled: false,
    priority: 100,
    rollout: { mode: 'all', plans: [], organizationIds: [] },
    window: { enabled: false, start: '00:00', end: '23:59', timezone: 'Asia/Kolkata' },
    schedules: [],
    keysEncrypted: null,
    keysLast4: {},
    monthlyBudgetUsd: null,
    hardCap: false,
    unitCostsUsd: {},
    contract: null,
    pendingApproval: null,
    markModified: jest.fn(),
    save: jest.fn(async () => doc),
    ...over,
  };
  doc.toObject = () => doc;
  return doc;
}

beforeEach(() => {
  jest.restoreAllMocks();
  publish.mockClear();
  jest.spyOn(StaffAuditLogModel, 'create').mockResolvedValue({} as never);
  jest.spyOn(StaffUserModel, 'findById').mockImplementation((() => ({ select: () => ({ lean: () => Promise.resolve(account) }) })) as never);
  jest.spyOn(VendorUsageModel, 'find').mockReturnValue(lean([]) as never);
  jest.spyOn(VendorUsageModel, 'aggregate').mockResolvedValue([] as never);
});

describe('who can do what', () => {
  it('lets finance in to Vendors but not to engineering pages, and keeps sales out', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockResolvedValue([] as never);
    jest.spyOn(VendorInvoiceModel, 'find').mockReturnValue({ sort: () => lean([]) } as never);
    jest.spyOn(VendorScoreModel, 'find').mockReturnValue(lean([]) as never);
    await request(app).get('/api/vendors').set('Authorization', `Bearer ${token(['finance'])}`).expect(200);
    await request(app).get('/api/queues').set('Authorization', `Bearer ${token(['finance'])}`).expect(403);
    await request(app).get('/api/vendors').set('Authorization', `Bearer ${token(['sales'])}`).expect(403);
  });

  it('only engineers switch vendors; only finance sets budgets', async () => {
    await request(app).put('/api/vendors/yelp/control').send({ enabled: false }).set('Authorization', `Bearer ${token(['finance'])}`).expect(403);
    await request(app).put('/api/vendors/yelp/budget').send({ monthlyBudgetUsd: 10 }).set('Authorization', `Bearer ${token(['engineer'])}`).expect(403);
  });

  it('switches a vendor off at once, tells the API, and writes the audit log', async () => {
    const doc = configDoc({ enabled: true });
    jest.spyOn(VendorConfigModel, 'findOne').mockResolvedValue(doc);
    const res = await request(app).put('/api/vendors/yelp/control').send({ enabled: false }).set('Authorization', `Bearer ${token(['engineer'])}`).expect(200);
    expect(res.body.data.config.enabled).toBe(false);
    expect(publish).toHaveBeenCalled();
    expect(StaffAuditLogModel.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'vendor.control.update', targetId: 'yelp' }));
  });
});

describe('two-person rule', () => {
  const engineer = { id: 'e1', email: 'e1@voxera.io', roles: ['engineer'] };
  const other = { id: 'e2', email: 'e2@voxera.io', roles: ['engineer'] };

  it('needs a budget, then a second person, to switch on a paid vendor', async () => {
    const doc = configDoc();
    jest.spyOn(VendorConfigModel, 'findOne').mockResolvedValue(doc);
    const svc = new VendorService();
    await expect(svc.updateControl('yelp', engineer, { enabled: true })).rejects.toThrow(/Set a monthly budget/);
    doc.monthlyBudgetUsd = 100;
    const asked = await svc.updateControl('yelp', engineer, { enabled: true });
    expect(asked.needsApproval).toBe(true);
    expect(doc.enabled).toBe(false);
    await expect(svc.approve('yelp', engineer)).rejects.toThrow(/Someone other than/);
    await svc.approve('yelp', other);
    expect(doc.enabled).toBe(true);
    expect(doc.pendingApproval).toBeNull();
  });

  it('applies a lower budget at once but holds a higher one for approval', async () => {
    const doc = configDoc({ monthlyBudgetUsd: 100 });
    jest.spyOn(VendorConfigModel, 'findOne').mockResolvedValue(doc);
    const svc = new VendorService();
    expect((await svc.setBudget('yelp', engineer, { monthlyBudgetUsd: 50 })).needsApproval).toBe(false);
    expect(doc.monthlyBudgetUsd).toBe(50);
    expect((await svc.setBudget('yelp', engineer, { monthlyBudgetUsd: 500 })).needsApproval).toBe(true);
    expect(doc.monthlyBudgetUsd).toBe(50);
    await svc.approve('yelp', other);
    expect(doc.monthlyBudgetUsd).toBe(500);
  });
});

describe('keys, schedules and bills', () => {
  const engineer = { id: 'e1', email: 'e1@voxera.io', roles: ['engineer'] };

  it('stores keys encrypted and only ever returns the last 4 characters', async () => {
    const doc = configDoc({ vendorId: 'data_partner' });
    jest.spyOn(VendorConfigModel, 'findOne').mockResolvedValue(doc);
    const res = await request(app)
      .put('/api/vendors/data_partner/keys')
      .send({ fields: { url: 'https://partner.example/api', key: 'sk_live_abcdef1234' } })
      .set('Authorization', `Bearer ${token(['engineer'])}`)
      .expect(200);
    expect(res.body.data.keysLast4).toEqual({ url: '/api', key: '1234' });
    expect(JSON.stringify(res.body)).not.toContain('sk_live');
    expect(decryptVendorKeys(doc.keysEncrypted)).toEqual({ url: 'https://partner.example/api', key: 'sk_live_abcdef1234' });
    const audit = (StaffAuditLogModel.create as jest.Mock).mock.calls[0][0];
    expect(JSON.stringify(audit)).not.toContain('sk_live');
    await expect(new VendorService().setKeys('data_partner', engineer, { password: 'x' })).rejects.toThrow(/Unknown key fields/);
  });

  it('refuses schedules in the past and contract-only vendors', async () => {
    jest.spyOn(VendorConfigModel, 'findOne').mockResolvedValue(configDoc({ vendorId: 'firebase' }));
    const svc = new VendorService();
    await expect(svc.addSchedule('firebase', engineer, { action: 'off', at: new Date(Date.now() - 60_000), note: '' })).rejects.toThrow(/future/);
    await expect(svc.addSchedule('pentest', engineer, { action: 'on', at: new Date(Date.now() + 3_600_000), note: '' })).rejects.toThrow(/can’t be switched/);
    const cfg = await svc.addSchedule('firebase', engineer, { action: 'off', at: new Date(Date.now() + 3_600_000), note: 'Maintenance' });
    expect(cfg.schedules).toHaveLength(1);
  });

  it('makes a scheduled switch-on of a paid vendor wait for someone else', async () => {
    const doc = configDoc({ vendorId: 'yelp', monthlyBudgetUsd: 100 });
    jest.spyOn(VendorConfigModel, 'findOne').mockResolvedValue(doc);
    const svc = new VendorService();
    const cfg = await svc.addSchedule('yelp', engineer, { action: 'on', at: new Date(Date.now() + 3_600_000), note: '' });
    expect(cfg.schedules[0]).toMatchObject({ requiresApproval: true, approvedBy: null });
    doc.schedules[0]._id = '64b0000000000000000000aa';
    await expect(svc.approveSchedule('yelp', engineer, '64b0000000000000000000aa')).rejects.toThrow(/Someone other than/);
    const approved = await svc.approveSchedule('yelp', { id: 'f1', email: 'f1@voxera.io', roles: ['finance'] }, '64b0000000000000000000aa');
    expect(approved.schedules[0].approvedBy).toBe('f1@voxera.io');
  });

  it('flags a bill more than 10% away from metered usage', async () => {
    (VendorUsageModel.aggregate as jest.Mock).mockResolvedValue([{ usd: 80 }]);
    jest.spyOn(VendorInvoiceModel, 'exists').mockResolvedValue(null as never);
    jest.spyOn(VendorInvoiceModel, 'create').mockImplementation((async (doc: any) => ({ ...doc, _id: 'i1', toObject: () => doc })) as never);
    const inv = await new VendorService().createInvoice('x', engineer, {
      number: 'X-1001',
      periodStart: new Date('2026-11-01'),
      periodEnd: new Date('2026-11-30'),
      amount: 100,
      currency: 'USD',
      amountUsd: 100,
      dueDate: new Date('2026-12-10'),
      documentUrl: '',
      notes: '',
    });
    expect(inv.reconciliation).toEqual({ meteredUsd: 80, gapPct: 20, flagged: true });
  });

  it('lists overdue bills, renewals inside their notice period, and waiting approvals', async () => {
    const now = new Date('2026-11-28T00:00:00Z');
    jest.spyOn(VendorInvoiceModel, 'find').mockReturnValue(lean([{ vendorId: 'x', number: 'X-1', currency: 'USD', amount: 40, dueDate: new Date('2026-11-20'), status: 'pending' }]) as never);
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(
      lean([
        { vendorId: 'webz', contract: { renewalDate: new Date('2027-01-15'), noticeDays: 30 }, pendingApproval: null, monthlyBudgetUsd: null },
        { vendorId: 'yelp', contract: null, pendingApproval: { action: 'enable', requestedByEmail: 'a@voxera.io', requestedAt: now }, monthlyBudgetUsd: null },
      ]) as never
    );
    const items = await new VendorService().attention(now);
    expect(items[0]!.kind).toBe('bill_overdue');
    expect(items.map((i) => i.kind).sort()).toEqual(['approval', 'bill_overdue', 'renewal']);
    expect(items.find((i) => i.kind === 'renewal')!.text).toMatch(/give notice by 2026-12-16/);
  });
});
