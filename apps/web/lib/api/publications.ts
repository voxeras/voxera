import { apiClient } from './client';
import type { Publication, PublicationAttempt } from '@voxera/types';

export interface CreatePublicationInput {
  socialProviderAccountId: string;
  targetType?: string;
  content?: {
    text?: string;
    hashtags?: string[];
    linkUrl?: string;
  };
  mediaAssetIds?: string[];
  thread?: Array<{ text: string; mediaAssetIds?: string[] }>;
  providerOptions?: Record<string, unknown>;
}

export interface SchedulePublicationInput {
  scheduledAt: string | Date;
  timezone?: string;
}

export const publicationsApi = {
  async list(params?: { contentItemId?: string; status?: string }): Promise<Publication[]> {
    return apiClient.get<Publication[]>('/api/v1/publications', { params });
  },

  async create(contentItemId: string, data: CreatePublicationInput): Promise<Publication> {
    return apiClient.post<Publication>(`/api/v1/publications/content/${contentItemId}`, data);
  },

  async getById(publicationId: string): Promise<Publication> {
    return apiClient.get<Publication>(`/api/v1/publications/${publicationId}`);
  },

  async update(publicationId: string, data: Partial<CreatePublicationInput>): Promise<Publication> {
    return apiClient.patch<Publication>(`/api/v1/publications/${publicationId}`, data);
  },

  async delete(publicationId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/publications/${publicationId}`);
  },

  async publishImmediately(publicationId: string): Promise<{ success: boolean; publication: Publication; attemptId: string }> {
    return apiClient.post<{ success: boolean; publication: Publication; attemptId: string }>(
      `/api/v1/publications/${publicationId}/publish`
    );
  },

  async schedule(publicationId: string, data: SchedulePublicationInput): Promise<Publication> {
    return apiClient.post<Publication>(`/api/v1/publications/${publicationId}/schedule`, data);
  },

  async reschedule(publicationId: string, data: SchedulePublicationInput): Promise<Publication> {
    return apiClient.post<Publication>(`/api/v1/publications/${publicationId}/reschedule`, data);
  },

  async cancel(publicationId: string, reason?: string): Promise<Publication> {
    return apiClient.post<Publication>(`/api/v1/publications/${publicationId}/cancel`, { reason });
  },

  async retry(publicationId: string, reason?: string): Promise<{ success: boolean; publication: Publication }> {
    return apiClient.post<{ success: boolean; publication: Publication }>(
      `/api/v1/publications/${publicationId}/retry`,
      { reason }
    );
  },

  async getInsights(publicationId: string): Promise<{
    provider: string;
    providerPublicationId: string;
    fetchedAt: string;
    impressions?: number;
    reach?: number;
    engagements?: number;
    likes?: number;
    comments?: number;
    shares?: number;
    clicks?: number;
    videoViews?: number;
    saves?: number;
    raw?: Record<string, number>;
  }> {
    return apiClient.get(`/api/v1/publications/${publicationId}/insights`);
  },

  async getAttempts(publicationId: string): Promise<PublicationAttempt[]> {
    return apiClient.get<PublicationAttempt[]>(`/api/v1/publications/${publicationId}/attempts`);
  },
};
