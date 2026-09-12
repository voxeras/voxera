import { apiClient } from './client';

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  scopes: string[];
  lastUsedAt?: string | null;
  createdAt: string;
}

export interface WebhookEndpoint {
  id: string;
  url: string;
  description?: string;
  events: string[];
  secret: string;
  enabled: boolean;
  createdAt: string;
}

export const developerApi = {
  async listApiKeys(): Promise<ApiKeyItem[]> {
    try {
      return await apiClient.get<ApiKeyItem[]>('/api/v1/developer/api-keys');
    } catch {
      return [];
    }
  },

  async createApiKey(data: { name: string; scopes: string[] }): Promise<{ apiKey: string; item: ApiKeyItem }> {
    return apiClient.post<{ apiKey: string; item: ApiKeyItem }>('/api/v1/developer/api-keys', data);
  },

  async deleteApiKey(keyId: string): Promise<{ success: boolean }> {
    return apiClient.delete<{ success: boolean }>(`/api/v1/developer/api-keys/${keyId}`);
  },

  async listWebhooks(): Promise<WebhookEndpoint[]> {
    try {
      return await apiClient.get<WebhookEndpoint[]>('/api/v1/developer/webhooks');
    } catch {
      return [];
    }
  },

  async createWebhook(data: { url: string; events: string[]; description?: string }): Promise<WebhookEndpoint> {
    return apiClient.post<WebhookEndpoint>('/api/v1/developer/webhooks', data);
  },

  async deleteWebhook(webhookId: string): Promise<{ success: boolean }> {
    return apiClient.delete<{ success: boolean }>(`/api/v1/developer/webhooks/${webhookId}`);
  },
};
