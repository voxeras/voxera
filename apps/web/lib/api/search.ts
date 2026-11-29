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

    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<SearchResultItem[]>('/api/v1/search', { params });
  },
};
