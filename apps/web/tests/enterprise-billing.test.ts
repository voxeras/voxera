import { auditApi } from '../lib/api/audit';
import { integrationsApi } from '../lib/api/integrations';
import { developerApi } from '../lib/api/developer';
import { billingApi } from '../lib/api/billing';

describe('Frontend Phase J: Enterprise, Integrations & Billing APIs', () => {
  it('should list enterprise audit logs with actor and IP details', async () => {
    const logs = await auditApi.list();
    expect(logs).toBeDefined();
    expect(logs.length).toBeGreaterThan(0);
    expect(logs[0].actor.email).toBeDefined();
  });

  it('should list and toggle third-party integrations', async () => {
    const integrations = await integrationsApi.list();
    expect(integrations).toBeDefined();
    expect(integrations.length).toBeGreaterThan(0);

    const toggle = await integrationsApi.toggle(integrations[0].id, false);
    expect(toggle.success).toBe(true);
  });

  it('should manage developer API keys and webhooks', async () => {
    const keys = await developerApi.listApiKeys();
    expect(keys).toBeDefined();

    const createdKey = await developerApi.createApiKey({
      name: 'Automated Test Key',
      scopes: ['content:publish'],
    });
    expect(createdKey.apiKey).toBeDefined();

    const webhooks = await developerApi.listWebhooks();
    expect(webhooks).toBeDefined();
  });

  it('should fetch subscription info, usage telemetry, and invoices', async () => {
    const sub = await billingApi.getSubscription();
    expect(sub).toBeDefined();
    expect(sub.priceMonthly).toBeGreaterThan(0);

    const usage = await billingApi.getUsage();
    expect(usage).toBeDefined();
    expect(usage.storageLimitMb).toBeGreaterThan(0);

    const invoices = await billingApi.getInvoices();
    expect(invoices).toBeDefined();
    expect(invoices.length).toBeGreaterThan(0);
  });
});
