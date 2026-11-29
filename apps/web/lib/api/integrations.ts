import { apiClient } from './client';

export interface ThirdPartyIntegration {
  id: string;
  name: string;
  category: 'crm' | 'analytics' | 'messaging' | 'storage' | 'ai';
  description: string;
  destinationKind: 'webhook' | 'token' | 'oauth';
  connected: boolean;
  hasDestination: boolean;
  lastDeliveryAt?: string | null;
  lastDeliveryError?: string | null;
  twoWaySync?: boolean;
  events?: string[];
  logoUrl?: string;
}

export const integrationsApi = {
  async list(): Promise<ThirdPartyIntegration[]> {
    return apiClient.get<ThirdPartyIntegration[]>('/api/v1/integrations');
  },

  async save(
    integrationId: string,
    destination: string,
    signingSecret?: string,
    fields?: Record<string, string>
  ): Promise<ThirdPartyIntegration> {
    return apiClient.put<ThirdPartyIntegration>(`/api/v1/integrations/${integrationId}`, {
      destination,
      signingSecret,
      fields,
    });
  },

  /** Where to send the browser to sign in with Salesforce. */
  async salesforceConnectUrl(): Promise<{ url: string }> {
    return apiClient.get<{ url: string }>('/api/v1/crm/salesforce/connect');
  },

  async toggle(integrationId: string, enabled: boolean): Promise<ThirdPartyIntegration> {
    return apiClient.post<ThirdPartyIntegration>(`/api/v1/integrations/${integrationId}/toggle`, { enabled });
  },

  async test(integrationId: string): Promise<ThirdPartyIntegration> {
    return apiClient.post<ThirdPartyIntegration>(`/api/v1/integrations/${integrationId}/test`);
  },

  async setEvents(integrationId: string, events: string[]): Promise<ThirdPartyIntegration> {
    return apiClient.post<ThirdPartyIntegration>(`/api/v1/integrations/${integrationId}/events`, { events });
  },

  async shopifyProducts(): Promise<{
    products: Array<{ id: string; title: string; image?: string | null }>;
    note: string | null;
  }> {
    return apiClient.get('/api/v1/integrations/shopify/products');
  },
};
