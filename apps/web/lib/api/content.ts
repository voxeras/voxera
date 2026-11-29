import { apiClient } from './client';
import type { ContentItem } from '@voxera/types';

export interface CreateContentItemInput {
  title?: string;
  contentType: 'post' | 'thread' | 'carousel' | 'story' | 'reel' | 'video' | 'template' | 'campaign' | 'draft';
  labels?: string[];
  tags?: string[];
  notes?: string;
  campaignId?: string | null;
  metadata?: Record<string, unknown>;
}

export interface ContentVersionRecord {
  _id: string;
  contentItemId: string;
  version: number;
  snapshot: unknown;
  changedBy: string;
  changeReason?: string;
  createdAt: string;
}

export const contentApi = {
  async list(params?: {
    status?: string;
    label?: string;
    tag?: string;
    campaignId?: string;
    contentType?: string;
    limit?: number;
  }): Promise<ContentItem[]> {
    return apiClient.get<ContentItem[]>('/api/v1/content', { params });
  },

  async create(data: CreateContentItemInput): Promise<ContentItem> {
    return apiClient.post<ContentItem>('/api/v1/content', data);
  },

  async getById(contentId: string): Promise<ContentItem> {
    return apiClient.get<ContentItem>(`/api/v1/content/${contentId}`);
  },

  async update(contentId: string, data: Partial<CreateContentItemInput>): Promise<ContentItem> {
    return apiClient.patch<ContentItem>(`/api/v1/content/${contentId}`, data);
  },

  async delete(contentId: string): Promise<{ message: string }> {
    return apiClient.delete<{ message: string }>(`/api/v1/content/${contentId}`);
  },

  async getVersions(contentId: string): Promise<ContentVersionRecord[]> {
    return apiClient.get<ContentVersionRecord[]>(`/api/v1/content/${contentId}/versions`);
  },

  async addNote(
    contentId: string,
    text: string,
    mentionedUserId?: string
  ): Promise<{ userId: string; name: string; text: string; createdAt: string }> {
    return apiClient.post(`/api/v1/content/${contentId}/notes`, {
      text,
      mentionedUserId: mentionedUserId || undefined,
    });
  },

  async restoreVersion(contentId: string, version: number, changeReason?: string): Promise<ContentItem> {
    return apiClient.post<ContentItem>(`/api/v1/content/${contentId}/versions/${version}/restore`, {
      changeReason,
    });
  },
};
