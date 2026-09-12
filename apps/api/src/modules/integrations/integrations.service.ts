import { IntegrationModel } from '../../database/models/integration.model';

export class IntegrationsService {
  public async listIntegrations(organizationId: string, workspaceId: string) {
    let connections = await IntegrationModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    });

    if (connections.length === 0) {
      const defaultCatalog = [
        {
          integrationId: 'int-slack',
          name: 'Slack',
          category: 'messaging' as const,
          enabled: false,
        },
        {
          integrationId: 'int-hubspot',
          name: 'HubSpot CRM',
          category: 'crm' as const,
          enabled: false,
        },
        {
          integrationId: 'int-canva',
          name: 'Canva',
          category: 'storage' as const,
          enabled: false,
        },
        {
          integrationId: 'int-zapier',
          name: 'Zapier',
          category: 'crm' as const,
          enabled: false,
        },
      ];

      for (const item of defaultCatalog) {
        await IntegrationModel.create({
          organizationId,
          workspaceId,
          ...item,
        });
      }

      connections = await IntegrationModel.find({ organizationId, workspaceId, deletedAt: null });
    }

    const descriptions: Record<string, string> = {
      'int-slack': 'Receive real-time alerts for customer mentions, approval requests, and publication failures.',
      'int-hubspot': 'Sync social lead inquiries and direct message contacts directly to CRM deals.',
      'int-canva': 'Import creative banners and multi-page graphics directly into the Voxera Media Library.',
      'int-zapier': 'Connect Voxera triggers and events to 5,000+ business applications.',
    };

    return connections.map((c) => ({
      id: c.integrationId,
      name: c.name,
      category: c.category,
      description: descriptions[c.integrationId] || 'Third-party integration connection',
      connected: c.enabled,
    }));
  }

  public async toggleIntegration(
    organizationId: string,
    workspaceId: string,
    integrationId: string,
    enabled: boolean
  ) {
    await IntegrationModel.findOneAndUpdate(
      { organizationId, workspaceId, integrationId },
      { $set: { enabled } },
      { upsert: true }
    );
    return { success: true };
  }
}
