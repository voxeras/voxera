import crypto from 'crypto';
import request from 'supertest';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { UserModel } from '@voxera/db/models/user.model';
import { CustomerNoteModel } from '@voxera/db/models/customer-note.model';
import { FeatureFlagModel } from '@voxera/db/models/feature-flag.model';
import { LeadModel } from '@voxera/db/models/lead.model';
import { SupportTicketModel } from '@voxera/db/models/support-ticket.model';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { loadStaffAuthConfig, signStaffAccessToken } from '@voxera/staff-auth';
import { createOpsApp } from '../src/app';
import { escapeRegex } from '../src/lib';

const env = { NODE_ENV: 'test', STAFF_JWT_SECRET: 'o'.repeat(40), STAFF_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex') } as NodeJS.ProcessEnv;
const opsAuth = loadStaffAuthConfig('ops', env);
const adminAuth = loadStaffAuthConfig('admin', env);
const app = createOpsApp({ staffAuth: opsAuth, webOrigin: 'http://localhost:3200' });
const STAFF_ID = '64b0000000000000000000aa';
const ORG_ID = '64b0000000000000000000bb';

let account: { status: string; roles: string[] } | null = null;
const as = (roles: string[], config = opsAuth) => (account = { status: 'active', roles }, {
  Authorization: `Bearer ${signStaffAccessToken({ id: STAFF_ID, email: 'ops@voxera.io', name: 'Ops', roles: roles as never }, config)}`,
});

function chain<T>(rows: T) {
  const q: Record<string, unknown> = {};
  for (const m of ['read', 'sort', 'skip', 'limit', 'select', 'lean']) q[m] = () => q;
  q.then = (resolve: (v: T) => unknown) => Promise.resolve(rows).then(resolve);
  return q as never;
}

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(StaffAuditLogModel, 'create').mockResolvedValue({} as never);
  jest.spyOn(StaffUserModel, 'findById').mockImplementation((() => ({ select: () => ({ lean: () => Promise.resolve(account) }) })) as never);
});

describe('ops console access', () => {
  it('rejects admin-console tokens', async () => {
    await request(app).get('/api/customers').set(as(['support'], adminAuth)).expect(401);
  });
  it('keeps engineers out of the ops console', async () => {
    await request(app).get('/api/customers').set(as(['engineer'])).expect(403);
  });
  it('lets only sales create leads', async () => {
    await request(app).post('/api/leads').set(as(['support'])).send({ name: 'A', email: 'a@b.co' }).expect(403);
  });
  it('keeps the sales pipeline from support and finance', async () => {
    await request(app).get('/api/leads').set(as(['support'])).expect(403);
    await request(app).get('/api/leads').set(as(['finance'])).expect(403);
  });
  it('lets only finance change customer limits', async () => {
    await request(app).put(`/api/customers/${ORG_ID}/limits`).set(as(['support'])).send({ members: 900 }).expect(403);
  });
  it('lets only superadmins change feature flags', async () => {
    await request(app).post('/api/config/flags').set(as(['finance'])).send({ key: 'x.y', name: 'X' }).expect(403);
  });
});

describe('customers', () => {
  it('searches safely and joins owner emails', async () => {
    const find = jest.spyOn(OrganizationModel, 'find').mockReturnValue(
      chain([{ _id: ORG_ID, name: 'Acme', slug: 'acme', planId: 'business', subscriptionStatus: 'active', ownerId: '64b0000000000000000000cc', usageCounters: { members: 4 }, createdAt: new Date() }])
    );
    jest.spyOn(OrganizationModel, 'countDocuments').mockReturnValue(chain(1));
    jest.spyOn(UserModel, 'find').mockReturnValue(chain([{ _id: '64b0000000000000000000cc', email: 'owner@acme.io' }]));
    const res = await request(app).get('/api/customers?q=acme(').set(as(['support'])).expect(200);
    expect(res.body.data[0]).toMatchObject({ name: 'Acme', ownerEmail: 'owner@acme.io', members: 4 });
    expect(res.body.meta).toMatchObject({ total: 1, page: 1 });
    const filter = find.mock.calls[0]![0] as { $or: Array<{ name?: RegExp }> };
    expect(filter.$or[0]!.name!.source).toBe('acme\\(');
  });

  it('records who wrote a note', async () => {
    jest.spyOn(OrganizationModel, 'exists').mockResolvedValue({ _id: ORG_ID } as never);
    const create = jest.spyOn(CustomerNoteModel, 'create').mockResolvedValue({ _id: 'n1' } as never);
    await request(app).post(`/api/customers/${ORG_ID}/notes`).set(as(['support'])).send({ body: 'Called about renewal' }).expect(201);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ organizationId: ORG_ID, authorEmail: 'ops@voxera.io' }));
    expect(StaffAuditLogModel.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'customer.note.create', console: 'ops' }));
  });

  it('refuses custom limits for non-enterprise customers', async () => {
    jest.spyOn(OrganizationModel, 'findById').mockResolvedValue({ planId: 'business' } as never);
    await request(app).put(`/api/customers/${ORG_ID}/limits`).set(as(['finance'])).send({ members: 900 }).expect(400);
  });

  it('rejects malformed ids before touching the database', async () => {
    await request(app).get('/api/customers/not-an-id').set(as(['support'])).expect(400);
  });
});

describe('tickets, leads and flags', () => {
  it('needs a customer or contact email for a ticket', async () => {
    await request(app).post('/api/tickets').set(as(['support'])).send({ subject: 'Login loop' }).expect(400);
  });

  it('numbers tickets after the last one', async () => {
    jest.spyOn(SupportTicketModel, 'findOne').mockReturnValue(chain({ number: 1041 }));
    const create = jest.spyOn(SupportTicketModel, 'create').mockResolvedValue({ _id: 't1' } as never);
    await request(app).post('/api/tickets').set(as(['support'])).send({ subject: 'Login loop', contactEmail: 'x@acme.io' }).expect(201);
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ number: 1042, createdByEmail: 'ops@voxera.io' }));
  });

  it('makes the creator the lead owner by default', async () => {
    jest.spyOn(LeadModel, 'create').mockResolvedValue({ _id: 'l1' } as never);
    jest.spyOn(StaffUserModel, 'findOne').mockResolvedValue({ _id: STAFF_ID, email: 'ops@voxera.io' } as never);
    await request(app).post('/api/leads').set(as(['sales'])).send({ name: 'Priya', email: 'priya@shop.in', valueMonthly: 199 }).expect(201);
    expect(LeadModel.create).toHaveBeenCalledWith(expect.objectContaining({ ownerEmail: 'ops@voxera.io', valueMonthly: 199 }));
  });

  it('validates flag keys', async () => {
    jest.spyOn(FeatureFlagModel, 'exists').mockResolvedValue(null);
    await request(app).post('/api/config/flags').set(as(['superadmin'])).send({ key: 'Bad Key!', name: 'X' }).expect(400);
  });

  it('serves the plan catalogue with local pricing', async () => {
    const res = await request(app).get('/api/config/plans?country=IN').set(as(['sales'])).expect(200);
    expect(res.body.data.plans.map((p: { slug: string }) => p.slug)).toEqual(['free', 'pro', 'business', 'enterprise']);
    expect(res.body.data.market.currency).toBe('INR');
  });
});

it('escapes regex input', () => {
  expect(escapeRegex('a.b*(c)')).toBe('a\\.b\\*\\(c\\)');
});
