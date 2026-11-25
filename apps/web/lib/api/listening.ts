import { apiClient } from './client';
import type { ListeningStream, ListeningMention, ListeningAlertRule } from '../../features/listening/types/listening.types';

export const listeningApi = {
  async listStreams(): Promise<ListeningStream[]> {
    try {
      return await apiClient.get<ListeningStream[]>('/api/v1/listening/streams');
    } catch {
      return [];
    }
  },

  async getStream(streamId: string): Promise<ListeningStream> {
    return apiClient.get<ListeningStream>(`/api/v1/listening/streams/${streamId}`);
  },

  async createStream(data: Partial<ListeningStream>): Promise<ListeningStream> {
    return apiClient.post<ListeningStream>('/api/v1/listening/streams', data);
  },

  async getFeed(params?: { streamId?: string; sentiment?: string; provider?: string }): Promise<ListeningMention[]> {
    try {
      return await apiClient.get<ListeningMention[]>('/api/v1/listening/feed', { params });
    } catch {
      return [];
    }
  },

  async listAlerts(): Promise<ListeningAlertRule[]> {
    try {
      return await apiClient.get<ListeningAlertRule[]>('/api/v1/listening/alerts');
    } catch {
      return [];
    }
  },

  async createAlert(data: Partial<ListeningAlertRule>): Promise<ListeningAlertRule> {
    return apiClient.post<ListeningAlertRule>('/api/v1/listening/alerts', {
      ...data,
      queryId: data.queryId || data.streamId,
      streamId: data.streamId || data.queryId,
    });
  },

  async searchStream(streamId: string): Promise<ListeningStream & { written?: number; notes?: string[] }> {
    return apiClient.post(`/api/v1/listening/streams/${streamId}/search`);
  },

  async sendToInbox(matchId: string): Promise<{ conversationId: string }> {
    return apiClient.post(`/api/v1/listening/mentions/${matchId}/inbox`);
  },
};
