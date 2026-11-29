import { apiClient } from './client';

export interface CampaignRecord {
  id: string;
  name: string;
  startsAt: string;
  endsAt: string;
}

export const campaignsApi = {
  async list(): Promise<CampaignRecord[]> {
    return apiClient.get<CampaignRecord[]>('/api/v1/campaigns');
  },

  async create(data: { name: string; startsAt: string; endsAt: string }): Promise<CampaignRecord> {
    return apiClient.post<CampaignRecord>('/api/v1/campaigns', data);
  },

  async remove(campaignId: string): Promise<{ success: boolean }> {
    return apiClient.delete<{ success: boolean }>(`/api/v1/campaigns/${campaignId}`);
  },
};
