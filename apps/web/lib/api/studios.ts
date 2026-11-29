import { apiClient } from './client';

function q(params?: Record<string, string | number | boolean | undefined | null>) {
  return params ? { params } : undefined;
}

const root = (provider: string, accountId: string) => `/api/v1/${provider}/${accountId}`;

export const studioApi = {
  capabilities: (provider: string, accountId: string) => apiClient.get<any>(`${root(provider, accountId)}/capabilities`),
  list: (provider: string, accountId: string, path: string, pageToken?: string) =>
    apiClient.get<any>(`${root(provider, accountId)}/${path}`, q({ pageToken })),
  patch: (provider: string, accountId: string, path: string, body: Record<string, unknown>) =>
    apiClient.patch<any>(`${root(provider, accountId)}/${path}`, body),
  post: (provider: string, accountId: string, path: string, body?: Record<string, unknown>) =>
    apiClient.post<any>(`${root(provider, accountId)}/${path}`, body),
  remove: (provider: string, accountId: string, path: string) => apiClient.delete<any>(`${root(provider, accountId)}/${path}`),
  insights: (provider: string, accountId: string, params?: Record<string, string | undefined>) =>
    apiClient.get<any>(`${root(provider, accountId)}/insights`, q(params)),
  analytics: (provider: string, accountId: string, params?: Record<string, string | undefined>) =>
    apiClient.get<any>(`${root(provider, accountId)}/analytics`, q(params)),
};
