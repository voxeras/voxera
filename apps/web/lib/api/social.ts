import { apiClient } from './client';
import type { SocialProviderAccount, SocialAccountConnection } from '@voxera/types';

export const socialApi = {
  async getProviders(): Promise<{ providers: unknown[] }> {
    return apiClient.get<{ providers: unknown[] }>('/api/v1/social/providers');
  },

  getConnectUrl(provider: string, workspaceId?: string): string {
    const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
    return `${base}/api/v1/social/connect/${provider}${workspaceId ? `?workspaceId=${workspaceId}` : ''}`;
  },

  async initiateConnect(provider: string, workspaceId?: string): Promise<{ authorizationUrl: string }> {
    return apiClient.get<{ authorizationUrl: string }>(`/api/v1/social/connect/${provider}`, {
      params: workspaceId ? { workspaceId } : undefined,
    });
  },

  async listAccounts(): Promise<SocialProviderAccount[]> {
    return apiClient.get<SocialProviderAccount[]>('/api/v1/social/accounts');
  },

  async getAccount(accountId: string): Promise<SocialProviderAccount> {
    return apiClient.get<SocialProviderAccount>(`/api/v1/social/accounts/${accountId}`);
  },

  async disconnectAccount(accountId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/social/accounts/${accountId}`);
  },

  async getConnections(accountId: string): Promise<SocialAccountConnection[]> {
    return apiClient.get<SocialAccountConnection[]>(`/api/v1/social/accounts/${accountId}/connections`);
  },

  async attachToWorkspace(accountId: string, workspaceId: string): Promise<SocialAccountConnection> {
    return apiClient.post<SocialAccountConnection>(
      `/api/v1/social/accounts/${accountId}/connections/${workspaceId}`
    );
  },

  async detachFromWorkspace(accountId: string, workspaceId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(
      `/api/v1/social/accounts/${accountId}/connections/${workspaceId}`
    );
  },

  async getSession(sessionId: string): Promise<any> {
    return apiClient.get<any>(`/api/v1/social/connection-sessions/${sessionId}`);
  },

  async confirmSession(
    sessionId: string,
    data: {
      accountIds: string[];
      workspaceIds?: string[];
      workspaceAssignments?: Array<{ providerAccountId: string; workspaceIds: string[] }>;
    }
  ): Promise<any> {
    return apiClient.post<any>(`/api/v1/social/connection-sessions/${sessionId}/confirm`, data);
  },

  async refreshMeta(): Promise<{
    sessionId: string;
    provider: string;
    discoveredAccounts: Array<{ providerAccountId: string; displayName?: string; provider?: string }>;
  }> {
    return apiClient.post(`/api/v1/social/refresh-meta`);
  },

  async connectSandboxAccount(data: {
    provider: string;
    username?: string;
    displayName?: string;
    profilePictureUrl?: string;
    metadata?: Record<string, any>;
  }): Promise<SocialProviderAccount> {
    return apiClient.post<SocialProviderAccount>('/api/v1/social/sandbox/connect', data);
  },
};
