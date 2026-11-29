import { automationsApi } from '../lib/api/automations';
import { mockApi, forbidden } from './helpers/mock-api';

describe('Frontend Phase H: Automations & Workflow Builder API', () => {
  it('lists automation rules', async () => {
    const rules = [{ id: 'auto-1', name: 'Escalate', trigger: { type: 'comment_received' }, actions: [{ id: 'a1' }] }];
    mockApi({ 'GET /api/v1/automations': rules });
    await expect(automationsApi.list()).resolves.toEqual(rules);
  });

  it('creates a workflow with the given definition and fetches it by id', async () => {
    const created = { id: 'auto-2', name: 'Test Workflow' };
    const { calls } = mockApi({ 'POST /api/v1/automations': created, 'GET /api/v1/automations/auto-2': created });

    const result = await automationsApi.create({
      name: 'Test Workflow',
      trigger: { type: 'comment_received' },
      conditions: [],
      actions: [{ id: 'a1', type: 'send_notification', config: {} }],
    } as any);
    expect(result).toEqual(created);
    expect(calls[0].body).toMatchObject({ name: 'Test Workflow', trigger: { type: 'comment_received' } });
    await expect(automationsApi.getById('auto-2')).resolves.toEqual(created);
  });

  it('retrieves run logs and propagates plan errors instead of returning an empty list', async () => {
    mockApi({
      'GET /api/v1/automations/auto-1/runs': [{ id: 'run-1', status: 'succeeded' }],
      'GET /api/v1/automations': forbidden(),
    });
    expect((await automationsApi.getRuns('auto-1'))[0].status).toBe('succeeded');
    await expect(automationsApi.list()).rejects.toMatchObject({ statusCode: 403 });
  });
});
