import { AiService } from '../src/modules/ai/ai.service';
import { IntegrationsService } from '../src/modules/integrations/integrations.service';
import { BillingService } from '../src/modules/billing/billing.service';
import { AiUsageModel } from '../src/database/models/ai-usage.model';
import { QuotaUsageModel } from '../src/database/models/quota-usage.model';
import { IntegrationModel } from '../src/database/models/integration.model';
import { SubscriptionModel } from '../src/database/models/subscription.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';
import { WorkspaceModel } from '../src/database/models/workspace.model';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';

import { registerFakeAiProvider } from './setup/fake-ai-provider';

beforeAll(() => registerFakeAiProvider('openai'));

describe('Phase 7 AI, Integrations & Billing Services', () => {
  let aiService: AiService;
  let integrationsService: IntegrationsService;
  let billingService: BillingService;

  beforeEach(() => {
    jest.clearAllMocks();
    aiService = new AiService();
    integrationsService = new IntegrationsService();
    billingService = new BillingService();

    jest.spyOn(QuotaUsageModel, 'findOne').mockResolvedValue({
      aiCreditsUsed: 10,
      aiCreditsLimit: 5000,
      storageUsedBytes: 500000,
      storageLimitBytes: 5000000000,
      save: jest.fn().mockResolvedValue(true),
    } as any);
    jest.spyOn(QuotaUsageModel, 'findOneAndUpdate').mockResolvedValue({
      aiCreditsUsed: 10,
      aiCreditsLimit: 5000,
    } as any);
    jest.spyOn(QuotaUsageModel, 'updateOne').mockResolvedValue({ modifiedCount: 1 } as any);
    jest.spyOn(AiUsageModel, 'create').mockResolvedValue({} as any);
  });

  it('should generate AI copy and track token usage', async () => {
    const result = await aiService.generate('org-1', 'u-1', 'Write a catchy headline');
    expect(result).toBeDefined();
    expect(result.content).toBeDefined();
    expect(result.usage.totalTokens).toBeGreaterThan(0);
  });

  it('should list and toggle third-party integrations', async () => {
    jest.spyOn(IntegrationModel, 'find').mockResolvedValue([
      {
        integrationId: 'int-slack',
        name: 'Slack',
        category: 'messaging',
        enabled: true,
      },
    ] as any);
    jest.spyOn(IntegrationModel, 'create').mockResolvedValue({} as any);
    jest.spyOn(IntegrationModel, 'findOne').mockResolvedValue(null);
    jest.spyOn(IntegrationModel, 'findOneAndUpdate').mockResolvedValue({
      integrationId: 'int-slack',
      name: 'Slack',
      category: 'messaging',
      enabled: false,
    } as any);

    const list = await integrationsService.listIntegrations('org-1', 'ws-1');
    expect(list.length).toBeGreaterThan(0);

    const toggle = await integrationsService.toggleIntegration('org-1', 'ws-1', 'int-slack', false);
    expect(toggle.id).toBe('int-slack');
    expect(toggle.connected).toBe(false);

    // Turning an integration on without a destination is refused instead of faking success.
    await expect(integrationsService.toggleIntegration('org-1', 'ws-1', 'int-slack', true)).rejects.toThrow(
      /Add a destination/
    );
  });

  it('should retrieve billing subscription and resource quotas', async () => {
    jest.spyOn(SubscriptionModel, 'findOne').mockResolvedValue({
      planId: 'plan_pro',
      planName: 'Professional Plan',
      status: 'active',
      currentPeriodEnd: new Date(),
      cancelAtPeriodEnd: false,
      priceMonthly: 79,
    } as any);

    jest.spyOn(OrganizationMembershipModel, 'countDocuments').mockResolvedValue(4 as any);
    jest.spyOn(WorkspaceModel, 'countDocuments').mockResolvedValue(3 as any);
    jest.spyOn(SocialProviderAccountModel, 'countDocuments').mockResolvedValue(6 as any);

    const sub = await billingService.getSubscription('org-1');
    expect(sub).toBeDefined();
    expect(sub.priceMonthly).toBe(79);

    const usage = await billingService.getUsage('org-1');
    expect(usage).toBeDefined();
    expect(usage.storageLimitMb).toBeGreaterThan(0);
  });
});
