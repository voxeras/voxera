import crypto from 'crypto';
import request from 'supertest';
import { ServiceCheckModel } from '@voxera/db/models/service-check.model';
import { IncidentModel } from '@voxera/db/models/incident.model';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { StaffAuditLogModel } from '@voxera/db/models/staff-audit-log.model';
import { loadStaffAuthConfig, signStaffAccessToken } from '@voxera/staff-auth';
import { evaluateComponents, transitions } from '../src/modules/monitoring/evaluate';
import { Monitor } from '../src/modules/monitoring/monitor';
import { createAdminApp } from '../src/app';
import { QueueService } from '../src/modules/queues/queue.service';
import { HealthService } from '../src/modules/health/health.service';

const up = (name: string, latencyMs = 20) => ({ name, status: 'up' as const, latencyMs });
const healthy = {
  dependencies: [up('MongoDB'), up('Redis')],
  services: [up('Customer API'), up('Customer web'), up('Ops API')],
  queues: [{ name: 'publishing', waiting: 3, active: 1, completed: 0, failed: 0, delayed: 400, isPaused: false }],
  stuck: [],
};

describe('component grading', () => {
  it('reports everything operational when healthy, ignoring scheduled (delayed) posts', () => {
    expect(evaluateComponents(healthy).every((c) => c.state === 'operational')).toBe(true);
  });
  it('marks the API down, slow services degraded', () => {
    const r = evaluateComponents({ ...healthy, services: [{ name: 'Customer API', status: 'down', latencyMs: 4000, detail: 'HTTP 502' }, up('Customer web', 3500)] });
    expect(r.find((c) => c.component === 'api')).toMatchObject({ state: 'outage', detail: 'HTTP 502' });
    expect(r.find((c) => c.component === 'web')?.state).toBe('degraded');
  });
  it('degrades publishing on backlog or stuck jobs, and calls a paused queue an outage', () => {
    const backlog = evaluateComponents({ ...healthy, queues: [{ ...healthy.queues[0]!, waiting: 900 }] });
    expect(backlog.find((c) => c.component === 'publishing')?.state).toBe('degraded');
    const stuck = evaluateComponents({ ...healthy, stuck: [{ jobId: '1', queue: 'publishing', name: 'x', durationSeconds: 900, data: {} }] });
    expect(stuck.find((c) => c.component === 'publishing')?.detail).toMatch(/over 5 minutes/);
    const paused = evaluateComponents({ ...healthy, queues: [{ ...healthy.queues[0]!, isPaused: true }] });
    expect(paused.find((c) => c.component === 'publishing')?.state).toBe('outage');
  });
  it('treats queue-based components as down when Redis is down', () => {
    const r = evaluateComponents({ ...healthy, dependencies: [up('MongoDB'), { name: 'Redis', status: 'down', latencyMs: 5, detail: 'ECONNREFUSED' }] });
    expect(r.find((c) => c.component === 'inbox')?.state).toBe('outage');
  });
  it('only reports real changes, not the first observation', () => {
    const r = evaluateComponents(healthy);
    expect(transitions({}, r)).toEqual([]);
    expect(transitions({ api: 'outage' }, r).map((c) => c.component)).toEqual(['api']);
  });
});

describe('monitor round', () => {
  const redisWith = (lock: boolean, previous: Record<string, string>) => ({
    set: jest.fn().mockResolvedValue(lock ? 'OK' : null),
    hgetall: jest.fn().mockResolvedValue(previous),
    hset: jest.fn().mockResolvedValue(1),
  });
  const health = { overview: jest.fn().mockResolvedValue({ dependencies: healthy.dependencies, services: healthy.services }) };
  const queues = { stats: jest.fn().mockResolvedValue(healthy.queues), stuck: jest.fn().mockResolvedValue([]) };
  const logger = { info: jest.fn(), warn: jest.fn(), error: jest.fn() };

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(ServiceCheckModel, 'insertMany').mockResolvedValue([] as never);
  });

  it('skips the round when another instance holds the lock', async () => {
    const m = new Monitor({ redis: redisWith(false, {}) as never, health: health as never, queues: queues as never, logger });
    expect(await m.runOnce()).toBeNull();
    expect(ServiceCheckModel.insertMany).not.toHaveBeenCalled();
  });

  it('records every component and alerts Slack once on recovery', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const m = new Monitor({ redis: redisWith(true, { api: 'outage', web: 'operational' }) as never, health: health as never, queues: queues as never, logger, alertWebhookUrl: 'https://hooks.slack.test/x', adminUrl: 'https://admin.voxera.test', fetchImpl: fetchImpl as never });
    const results = await m.runOnce();
    expect(results).toHaveLength(6);
    expect((ServiceCheckModel.insertMany as jest.Mock).mock.calls[0][0]).toHaveLength(6);
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    const text = JSON.parse(fetchImpl.mock.calls[0][1].body).text;
    expect(text).toContain('*API* is operational');
    expect(text).not.toContain('Web app');
  });
});

describe('incidents', () => {
  const env = { NODE_ENV: 'test', STAFF_JWT_SECRET: 'i'.repeat(40), STAFF_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex') } as NodeJS.ProcessEnv;
  const auth = loadStaffAuthConfig('admin', env);
  const app = createAdminApp({ staffAuth: auth, webOrigin: 'http://x', queues: new QueueService(() => ({}) as never), health: new HealthService(null, []) });
  const token = signStaffAccessToken({ id: '64b0000000000000000000ee', email: 'eng@voxera.io', name: 'Eng', roles: ['engineer'] }, auth);

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(StaffAuditLogModel, 'create').mockResolvedValue({} as never);
    jest.spyOn(StaffUserModel, 'findById').mockImplementation((() => ({ select: () => ({ lean: () => Promise.resolve({ status: 'active', roles: ['engineer'] }) }) })) as never);
  });

  it('publishes an incident with its first update', async () => {
    const create = jest.spyOn(IncidentModel, 'create').mockImplementation((async (doc: Record<string, unknown>) => ({ _id: 'inc1', ...doc })) as never);
    await request(app)
      .post('/api/incidents')
      .set('Authorization', `Bearer ${token}`)
      .send({ title: 'Delayed publishing', impact: 'major', components: ['publishing'], message: 'Investigating delays' })
      .expect(201);
    expect(create.mock.calls[0]![0]).toMatchObject({ status: 'investigating', updates: [expect.objectContaining({ body: 'Investigating delays', byEmail: 'eng@voxera.io' })] });
  });

  it('rejects unknown components', async () => {
    await request(app).post('/api/incidents').set('Authorization', `Bearer ${token}`).send({ title: 'x y z', impact: 'minor', components: ['billing'], message: 'abc' }).expect(400);
  });

  it('stamps the resolution time when resolved', async () => {
    const incident = { _id: 'inc1', status: 'monitoring', resolvedAt: null, updates: [] as unknown[], save: jest.fn() };
    jest.spyOn(IncidentModel, 'findById').mockResolvedValue(incident as never);
    await request(app).post('/api/incidents/64b0000000000000000000aa/updates').set('Authorization', `Bearer ${token}`).send({ status: 'resolved', message: 'All clear' }).expect(200);
    expect(incident.status).toBe('resolved');
    expect(incident.resolvedAt).toBeInstanceOf(Date);
  });
});
