import { apiClient } from './client';
import type { ListeningStream, ListeningMention, ListeningAlertRule } from '../../features/listening/types/listening.types';

export const listeningApi = {
  async listStreams(): Promise<ListeningStream[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<ListeningStream[]>('/api/v1/listening/streams');
  },

  async getStream(streamId: string): Promise<ListeningStream> {
    return apiClient.get<ListeningStream>(`/api/v1/listening/streams/${streamId}`);
  },

  async createStream(data: Partial<ListeningStream>): Promise<ListeningStream> {
    return apiClient.post<ListeningStream>('/api/v1/listening/streams', data);
  },

  async getFeed(params?: { streamId?: string; sentiment?: string; provider?: string }): Promise<ListeningMention[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<ListeningMention[]>('/api/v1/listening/feed', { params });
  },

  async listAlerts(): Promise<ListeningAlertRule[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<ListeningAlertRule[]>('/api/v1/listening/alerts');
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

  /** Hides a mention and tells the data vendor's quality score it missed. */
  async markNotRelevant(matchId: string, undo = false): Promise<{ irrelevant: boolean }> {
    const path = `/api/v1/listening/mentions/${matchId}/not-relevant`;
    return undo ? apiClient.delete(path) : apiClient.post(path);
  },
};
