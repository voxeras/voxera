import { apiClient } from './client';

export const linksApi = {
  async create(url: string): Promise<{ code: string; url: string; clicks: number }> {
    return apiClient.post('/api/v1/links', { url });
  },

  async counts(codes: string[]): Promise<Array<{ code: string; clicks: number }>> {
    if (codes.length === 0) return [];
    return apiClient.get('/api/v1/links', { params: { codes: codes.join(',') } });
  },
};
