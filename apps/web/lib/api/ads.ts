import { apiClient } from './client';

export interface AdAccountRecord {
  id: string;
  provider: string;
  externalAccountId: string;
  approvalThreshold?: number;
}

export interface AdCampaignRecord {
  id: string;
  adAccountId: string;
  provider: string;
  name: string;
  dailyBudget: number;
  sourceId: string;
  objective?: string | null;
  country?: string | null;
  audienceId?: string | null;
  pixelId?: string | null;
  status: 'paused' | 'on' | 'refused';
  networkCampaignId: string | null;
  networkGroupId: string | null;
  networkAdId: string | null;
  note: string | null;
  publicationId?: string | null;
  endsAt?: string | null;
  totalBudget?: number | null;
  needsApproval?: boolean;
  results?: AdResults | null;
}

export interface AdResults {
  impressions: number;
  clicks: number;
  spend: number;
  reach?: number | null;
  ctr: number;
  cpc: number | null;
  syncedAt?: string | null;
  error?: string | null;
}

export interface AdsSummary {
  totals: AdResults;
  lastSyncedAt: string | null;
  byProvider: Array<AdResults & { provider: string; campaigns: number }>;
  accounts: Array<{ id: string; provider: string; externalAccountId: string; spend: number; approvalThreshold: number }>;
  pendingApprovals: number;
  campaigns: AdCampaignRecord[];
}

export const adsApi = {
  async summary(): Promise<AdsSummary> {
    return apiClient.get<AdsSummary>('/api/v1/ads/summary');
  },

  async listAccounts(): Promise<AdAccountRecord[]> {
    return apiClient.get<AdAccountRecord[]>('/api/v1/ads/accounts');
  },

  async saveAccount(data: { provider: string; externalAccountId: string; accessToken: string }): Promise<AdAccountRecord> {
    return apiClient.post<AdAccountRecord>('/api/v1/ads/accounts', data);
  },

  async removeAccount(accountId: string): Promise<{ success: boolean }> {
    return apiClient.delete<{ success: boolean }>(`/api/v1/ads/accounts/${accountId}`);
  },

  async listCampaigns(sourceId?: string): Promise<AdCampaignRecord[]> {
    return apiClient.get<AdCampaignRecord[]>('/api/v1/ads/campaigns', { params: { sourceId } });
  },

  async createCampaign(data: {
    adAccountId: string;
    name: string;
    dailyBudget: number;
    sourceId: string;
    objective?: string;
    country?: string;
    audienceId?: string;
    pixelId?: string;
  }): Promise<AdCampaignRecord> {
    return apiClient.post<AdCampaignRecord>('/api/v1/ads/campaigns', data);
  },

  async getInsights(campaignId: string): Promise<{ insights: Record<string, number> | null; note: string | null }> {
    return apiClient.get(`/api/v1/ads/campaigns/${campaignId}/insights`);
  },

  async boost(data: { publicationId: string; adAccountId: string; dailyBudget: number; days: number; country: string; ageMin?: number; ageMax?: number; seniorities?: number[] }): Promise<AdCampaignRecord> {
    return apiClient.post<AdCampaignRecord>('/api/v1/ads/boost', data);
  },

  async approveCampaign(campaignId: string): Promise<AdCampaignRecord> {
    return apiClient.post<AdCampaignRecord>(`/api/v1/ads/campaigns/${campaignId}/approve`);
  },

  async setApprovalThreshold(accountId: string, threshold: number): Promise<{ id: string; approvalThreshold: number }> {
    return apiClient.put(`/api/v1/ads/accounts/${accountId}/approval-threshold`, { threshold });
  },

  async enableCampaign(campaignId: string): Promise<AdCampaignRecord> {
    return apiClient.post<AdCampaignRecord>(`/api/v1/ads/campaigns/${campaignId}/enable`);
  },

  async pauseCampaign(campaignId: string): Promise<AdCampaignRecord> {
    return apiClient.post<AdCampaignRecord>(`/api/v1/ads/campaigns/${campaignId}/pause`);
  },
};
