import crypto from 'crypto';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { StaffSessionModel } from '@voxera/db/models/staff-session.model';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { decryptSecret, loadStaffAuthConfig, signStaffAccessToken, totpCode } from '@voxera/staff-auth';
import { createAdminApp } from '../src/app';
import { QueueService } from '../src/modules/queues/queue.service';
import { HealthService } from '../src/modules/health/health.service';

const env = { NODE_ENV: 'test', STAFF_JWT_SECRET: 's'.repeat(40), STAFF_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex') } as NodeJS.ProcessEnv;
const adminAuth = loadStaffAuthConfig('admin', env);
const opsAuth = loadStaffAuthConfig('ops', env);

const fakeJob = { id: '7', name: 'PublishPostJob', failedReason: 'HTTP 429', stacktrace: ['at /Users/alice/voxera/x.ts:1'], attemptsMade: 5, data: { postId: 'p1', accessToken: 'secret' }, timestamp: 1, finishedOn: 2, retry: jest.fn(), remove: jest.fn() };
const fakeQueue = {
  getJobCounts: jest.fn().mockResolvedValue({ waiting: 1, active: 0, completed: 3, failed: 1, delayed: 0 }),
  isPaused: jest.fn().mockResolvedValue(false),
  getFailed: jest.fn().mockResolvedValue([fakeJob]),
  getActive: jest.fn().mockResolvedValue([]),
  getJob: jest.fn().mockResolvedValue(fakeJob),
  pause: jest.fn(),
  resume: jest.fn(),
  close: jest.fn(),
};

const app = createAdminApp({
  staffAuth: adminAuth,
  webOrigin: 'http://localhost:3100',
  queues: new QueueService(() => fakeQueue as never),
  health: new HealthService(null, []),
});

// What the staff account looks like in the database right now (requireStaff re-reads it).
let account: { status: string; roles: string[] } | null = null;

const token = (roles: string[], config = adminAuth) => {
  account = { status: 'active', roles };
  return signStaffAccessToken({ id: '64b000000000000000000001', email: 'e@voxera.io', name: 'E', roles: roles as never }, config);
};

beforeEach(() => {
  jest.restoreAllMocks();
  jest.spyOn(StaffAuditLogModel, 'create').mockResolvedValue({} as never);
  jest.spyOn(StaffUserModel, 'findById').mockImplementation((() => ({ select: () => ({ lean: () => Promise.resolve(account) }) })) as never);
});

describe('console access', () => {
  it('rejects requests without a staff token', async () => {
    await request(app).get('/api/queues').expect(401);
  });
  it('rejects a token issued for the ops console', async () => {
    await request(app).get('/api/queues').set('Authorization', `Bearer ${token(['engineer'], opsAuth)}`).expect(401);
  });
  it('rejects staff without an engineering role', async () => {
    await request(app).get('/api/queues').set('Authorization', `Bearer ${token(['support'])}`).expect(403);
  });
  it('locks out a disabled account straight away, even with a valid token', async () => {
    const t = token(['engineer']);
    account = { status: 'disabled', roles: ['engineer'] };
    await request(app).get('/api/queues').set('Authorization', `Bearer ${t}`).expect(401);
  });
  it('applies role changes on the next request', async () => {
    const t = token(['engineer']);
    account = { status: 'active', roles: ['support'] };
    await request(app).get('/api/queues').set('Authorization', `Bearer ${t}`).expect(403);
  });
  it('returns 400, not 500, for a malformed staff id', async () => {
    await request(app).patch('/api/staff/not-an-id').set('Authorization', `Bearer ${token(['superadmin'])}`).send({ status: 'disabled' }).expect(400);
  });
  it('keeps staff management to superadmins', async () => {
    await request(app).get('/api/staff').set('Authorization', `Bearer ${token(['engineer'])}`).expect(403);
  });
});

describe('queues', () => {
  const auth = () => ({ Authorization: `Bearer ${token(['engineer'])}` });

  it('lists every queue with counts', async () => {
    const res = await request(app).get('/api/queues').set(auth()).expect(200);
    expect(res.body.data.length).toBeGreaterThan(10);
    expect(res.body.data[0]).toMatchObject({ waiting: 1, failed: 1, isPaused: false });
  });

  it('redacts job data and local paths in failed jobs', async () => {
    const res = await request(app).get('/api/queues/failed?queue=publishing').set(auth()).expect(200);
    expect(res.body.data[0].data.accessToken).not.toBe('secret');
    expect(res.body.data[0].stackTrace[0]).toContain('/app/');
  });

  it('refuses queue names Voxera does not define', async () => {
    await request(app).post('/api/queues/not-a-queue/jobs/1/retry').set(auth()).expect(400);
  });

  it('retries a job and records who did it', async () => {
    await request(app).post('/api/queues/publishing/jobs/7/retry').set(auth()).expect(200);
    expect(fakeJob.retry).toHaveBeenCalled();
    expect(StaffAuditLogModel.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'queue.job.retry', console: 'admin' }));
  });
});

describe('staff sign-in', () => {
  const password = 'correct horse battery';
  let user: Record<string, unknown>;

  beforeEach(async () => {
    user = { _id: '64b000000000000000000002', email: 'eng@voxera.io', name: 'Eng', roles: ['engineer'], status: 'active', passwordHash: await bcrypt.hash(password, 4), totpEnabled: false, failedLoginCount: 0 };
    jest.spyOn(StaffUserModel, 'findOne').mockReturnValue({ select: () => Promise.resolve(user) } as never);
    jest.spyOn(StaffUserModel, 'updateOne').mockImplementation(((_q: unknown, update: Record<string, unknown>) => {
      Object.assign(user, update);
      return Promise.resolve({}) as never;
    }) as never);
    jest.spyOn(StaffSessionModel, 'create').mockResolvedValue({} as never);
  });

  it('enrols an authenticator on first sign-in, then requires the code', async () => {
    const first = await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password }).expect(200);
    expect(first.body.data.step).toBe('enroll');
    expect(first.body.data.otpauthUrl).toMatch(/^otpauth:\/\/totp\//);
    const secret = decryptSecret(user.totpSecretEncrypted as string, adminAuth.encryptionKey);
    expect(secret).toBe(first.body.data.secret);

    const done = await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password, totpCode: totpCode(secret) }).expect(200);
    expect(done.body.data.step).toBe('done');
    expect(done.body.data.accessToken).toBeTruthy();
    expect(done.headers['set-cookie'][0]).toMatch(/vx_staff_rt=.*HttpOnly.*SameSite=Strict/);
    expect(user.totpEnabled).toBe(true);
  });

  it('asks for the code once 2FA is on, and rejects a wrong one', async () => {
    await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password });
    user.totpEnabled = true;
    const step = await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password }).expect(200);
    expect(step.body.data.step).toBe('totp');
    await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password, totpCode: '000000' }).expect(401);
  });

  it('refuses a code that was already used to sign in', async () => {
    await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password });
    const secret = decryptSecret(user.totpSecretEncrypted as string, adminAuth.encryptionKey);
    const code = totpCode(secret);
    await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password, totpCode: code }).expect(200);
    expect(typeof user.totpLastStep).toBe('number');
    await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password, totpCode: code }).expect(401);
  });

  it('does not throttle session refreshes like sign-ins', async () => {
    for (let i = 0; i < 25; i++) {
      const res = await request(app).post('/api/auth/refresh');
      expect(res.status).toBe(401);
    }
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    const wrong = await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password: 'nope' }).expect(401);
    (StaffUserModel.findOne as jest.Mock).mockReturnValue({ select: () => Promise.resolve(null) });
    const unknown = await request(app).post('/api/auth/login').send({ email: 'who@voxera.io', password: 'nope' }).expect(401);
    expect(wrong.body.error.message).toBe(unknown.body.error.message);
  });

  it('locks the account after five failed attempts', async () => {
    for (let i = 0; i < 5; i++) await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password: 'nope' });
    expect(user.lockedUntil).toBeInstanceOf(Date);
    await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password }).expect(429);
  });

  it('keeps sales and support out of the engineering console', async () => {
    user.roles = ['sales'];
    await request(app).post('/api/auth/login').send({ email: 'eng@voxera.io', password }).expect(403);
  });
});

describe('config', () => {
  it('treats empty optional settings as not set', () => {
    const { loadConfig } = jest.requireActual('../src/config');
    const config = loadConfig({
      NODE_ENV: 'test',
      MONGODB_URI: 'mongodb://localhost/test',
      STAFF_JWT_SECRET: 'x'.repeat(40),
      STAFF_ENCRYPTION_KEY: 'a'.repeat(64),
      ALERT_SLACK_WEBHOOK_URL: '',
      OPSGENIE_API_URL: '',
      PAGERDUTY_ROUTING_KEY: '',
    } as NodeJS.ProcessEnv);
    expect(config.alertWebhookUrl).toBeUndefined();
    expect(config.pager.pagerDutyRoutingKey).toBeUndefined();
  });
});
