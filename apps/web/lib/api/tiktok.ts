import { apiClient } from './client';

export interface TikTokCreatorInfo {
  avatarUrl: string | null;
  username: string;
  nickname: string;
  privacyLevelOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoPostDurationSec: number | null;
}

export const tiktokApi = {
  creatorInfo: (accountId: string) => apiClient.get<TikTokCreatorInfo>(`/api/v1/tiktok/${accountId}/creator-info`),
};
