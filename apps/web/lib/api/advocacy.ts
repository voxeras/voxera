import { apiClient } from './client';

export interface AdvocacyPack {
  id: string;
  title: string;
  text: string;
  mediaAssetIds: string[];
  approved: boolean;
}

export interface AdvocacyAccount {
  id: string;
  provider: string;
  username: string;
  displayName: string;
  accountPurpose: string;
}

export interface AdvocacyLeader {
  userId: string;
  name: string;
  shares: number;
}

export const advocacyApi = {
  listPacks: () => apiClient.get<AdvocacyPack[]>('/api/v1/advocacy/packs'),
  createPack: (data: { title: string; text: string; mediaAssetIds?: string[] }) =>
    apiClient.post<AdvocacyPack>('/api/v1/advocacy/packs', data),
  listAccounts: () => apiClient.get<AdvocacyAccount[]>('/api/v1/advocacy/accounts'),
  bindAccount: (accountId: string, purpose: 'advocacy' | 'workspace') =>
    apiClient.post(`/api/v1/advocacy/accounts/${accountId}/purpose`, { purpose }),
  share: (data: { packId: string; socialProviderAccountId: string }) =>
    apiClient.post<{ id: string; status: string; providerPublicationId: string | null; note: string | null }>(
      '/api/v1/advocacy/share',
      data
    ),
  leaderboard: () => apiClient.get<AdvocacyLeader[]>('/api/v1/advocacy/leaderboard'),
};
