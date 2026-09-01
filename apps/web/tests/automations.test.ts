import { automationsApi } from '../lib/api/automations';

describe('Frontend Phase H: Automations & Workflow Builder API', () => {
  it('should list automation rules with execution stats', async () => {
    const list = await automationsApi.list();
    expect(list).toBeDefined();
    expect(list.length).toBeGreaterThan(0);
    expect(list[0].trigger).toBeDefined();
    expect(list[0].actions.length).toBeGreaterThan(0);
  });

  it('should create and retrieve new automation workflow', async () => {
    const created = await automationsApi.create({
      name: 'Test Workflow',
      trigger: { type: 'new_message' },
      conditions: [],
      actions: [{ id: 'a1', type: 'send_notification', config: {} }],
    });
    expect(created).toBeDefined();
    expect(created.name).toBe('Test Workflow');

    const fetched = await automationsApi.getById(created.id);
    expect(fetched).toBeDefined();
  });

  it('should retrieve execution run logs for an automation rule', async () => {
    const runs = await automationsApi.getRuns('auto-1');
    expect(runs).toBeDefined();
    expect(runs.length).toBeGreaterThan(0);
    expect(runs[0].status).toBe('succeeded');
  });
});
