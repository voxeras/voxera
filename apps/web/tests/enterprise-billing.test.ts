import { auditApi } from '../lib/api/audit';
import { integrationsApi } from '../lib/api/integrations';
import { developerApi } from '../lib/api/developer';
import { billingApi } from '../lib/api/billing';
import { mockApi, forbidden } from './helpers/mock-api';

describe('Frontend Phase J: Enterprise, Integrations & Billing APIs', () => {
  it('lists audit logs with actor details', async () => {
    mockApi({ 'GET /api/v1/audit-logs': [{ id: 'l1', actor: { email: 'owner@acme.com' }, action: 'login' }] });
    expect((await auditApi.list())[0].actor.email).toBe('owner@acme.com');
  });

  it('lists integrations and toggles one through its toggle endpoint', async () => {
    const slack = { id: 'int-slack', name: 'Slack', connected: false };
    const { calls } = mockApi({
      'GET /api/v1/integrations': [slack],
      'POST /api/v1/integrations/int-slack/toggle': { ...slack, connected: false },
    });
    const [first] = await integrationsApi.list();
    const toggled = await integrationsApi.toggle(first.id, false);
    expect(toggled.id).toBe('int-slack');
    expect(calls[1].body).toMatchObject({ enabled: false });
  });

  it('manages API keys and webhooks, surfacing plan errors', async () => {
    mockApi({
      'GET /api/v1/developer/api-keys': [],
      'POST /api/v1/developer/api-keys': { apiKey: 'vx_live_secret', item: { id: 'k1', name: 'CI' } },
      'GET /api/v1/developer/webhooks': forbidden(),
    });
    expect(await developerApi.listApiKeys()).toEqual([]);
    expect((await developerApi.createApiKey({ name: 'CI', scopes: ['content:publish'] })).apiKey).toBe('vx_live_secret');
    await expect(developerApi.listWebhooks()).rejects.toMatchObject({ statusCode: 403 });
  });

  it('fetches subscription, usage and invoices', async () => {
    mockApi({
      'GET /api/v1/billing/subscription': { planId: 'plan_pro', priceMonthly: 79 },
      'GET /api/v1/billing/usage': { storageLimitMb: 10240 },
      'GET /api/v1/billing/invoices': [{ id: 'inv-1' }],
    });
    expect((await billingApi.getSubscription()).priceMonthly).toBe(79);
    expect((await billingApi.getUsage()).storageLimitMb).toBe(10240);
    expect(await billingApi.getInvoices()).toHaveLength(1);
  });
});
