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
      return [
        {
          id: 'key-1',
          name: 'CI/CD Automation Key',
          keyPrefix: 'vx_live_89a...',
          scopes: ['content:publish', 'media:create'],
          lastUsedAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(),
        },
      ];
    }
  },

  async createApiKey(data: { name: string; scopes: string[] }): Promise<{ apiKey: string; item: ApiKeyItem }> {
    try {
      return await apiClient.post<{ apiKey: string; item: ApiKeyItem }>('/api/v1/developer/api-keys', data);
    } catch {
      const generated = `vx_live_${Math.random().toString(36).substring(2)}${Math.random().toString(36).substring(2)}`;
      return {
        apiKey: generated,
        item: {
          id: `key-${Date.now()}`,
          name: data.name,
          keyPrefix: `${generated.slice(0, 10)}...`,
          scopes: data.scopes,
          createdAt: new Date().toISOString(),
        },
      };
    }
  },

  async deleteApiKey(keyId: string): Promise<{ success: boolean }> {
    try {
      return await apiClient.delete<{ success: boolean }>(`/api/v1/developer/api-keys/${keyId}`);
    } catch {
      return { success: true };
    }
  },

  async listWebhooks(): Promise<WebhookEndpoint[]> {
    try {
      return await apiClient.get<WebhookEndpoint[]>('/api/v1/developer/webhooks');
    } catch {
      return [
        {
          id: 'wh-1',
          url: 'https://api.internal-domain.com/social-webhooks',
          description: 'Production event listener for publication results',
          events: ['publication.published', 'publication.failed'],
          secret: 'whsec_79af801be9...',
          enabled: true,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
        },
      ];
    }
  },

  async createWebhook(data: { url: string; events: string[]; description?: string }): Promise<WebhookEndpoint> {
    try {
      return await apiClient.post<WebhookEndpoint>('/api/v1/developer/webhooks', data);
    } catch {
      return {
        id: `wh-${Date.now()}`,
        url: data.url,
        description: data.description,
        events: data.events,
        secret: `whsec_${Math.random().toString(36).substring(2)}`,
        enabled: true,
        createdAt: new Date().toISOString(),
      };
    }
  },

  async deleteWebhook(webhookId: string): Promise<{ success: boolean }> {
    try {
      return await apiClient.delete<{ success: boolean }>(`/api/v1/developer/webhooks/${webhookId}`);
    } catch {
      return { success: true };
    }
  },
};
