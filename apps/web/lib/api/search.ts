import { apiClient } from './client';

export interface SearchResultItem {
  id: string;
  category: 'content' | 'media' | 'social_account' | 'publication' | 'member' | 'conversation';
  title: string;
  subtitle?: string;
  preview?: string;
  deepLink: string;
  metadata?: Record<string, unknown>;
}

export const searchApi = {
  async query(params: { q: string; category?: string }): Promise<SearchResultItem[]> {
    if (!params.q.trim()) return [];

    try {
      return await apiClient.get<SearchResultItem[]>('/api/v1/search', { params });
    } catch {
      return [];
    }
  },
};
