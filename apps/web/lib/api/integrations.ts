import { apiClient } from './client';

export interface ThirdPartyIntegration {
  id: string;
  name: string;
  category: 'crm' | 'analytics' | 'messaging' | 'storage' | 'ai';
  description: string;
  logoUrl?: string;
  connected: boolean;
  config?: Record<string, unknown>;
}

export const integrationsApi = {
  async list(): Promise<ThirdPartyIntegration[]> {
    try {
      return await apiClient.get<ThirdPartyIntegration[]>('/api/v1/integrations');
    } catch {
      return [
        {
          id: 'int-slack',
          name: 'Slack',
          category: 'messaging',
          description: 'Receive real-time alerts for customer mentions, approval requests, and publication failures.',
          connected: false,
        },
        {
          id: 'int-hubspot',
          name: 'HubSpot CRM',
          category: 'crm',
          description: 'Sync social lead inquiries and direct message contacts directly to CRM deals.',
          connected: false,
        },
        {
          id: 'int-canva',
          name: 'Canva',
          category: 'storage',
          description: 'Import creative banners and multi-page graphics directly into the Voxera Media Library.',
          connected: false,
        },
        {
          id: 'int-zapier',
          name: 'Zapier',
          category: 'crm',
          description: 'Connect Voxera triggers and events to 5,000+ business applications.',
          connected: false,
        },
      ];
    }
  },

  async toggle(integrationId: string, enabled: boolean): Promise<{ success: boolean }> {
    try {
      return await apiClient.post<{ success: boolean }>(`/api/v1/integrations/${integrationId}/toggle`, { enabled });
    } catch {
      return { success: true };
    }
  },
};
