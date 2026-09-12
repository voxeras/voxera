import { apiClient } from './client';
import type {
  InboxConversation,
  InboxMessage,
  SavedReply,
  ConversationStatus,
  ConversationPriority,
} from '../../features/inbox/types/inbox.types';

export const inboxApi = {
  async listConversations(params?: {
    status?: string;
    provider?: string;
    priority?: string;
    assignedTo?: string;
    unread?: boolean;
    search?: string;
  }): Promise<InboxConversation[]> {
    try {
      return await apiClient.get<InboxConversation[]>('/api/v1/inbox/conversations', { params });
    } catch {
      return [];
    }
  },

  async getMessages(conversationId: string): Promise<InboxMessage[]> {
    try {
      return await apiClient.get<InboxMessage[]>(`/api/v1/inbox/conversations/${conversationId}/messages`);
    } catch {
      return [];
    }
  },

  async sendMessage(
    conversationId: string,
    data: { content: string; isInternalNote?: boolean }
  ): Promise<InboxMessage> {
    return apiClient.post<InboxMessage>(
      `/api/v1/inbox/conversations/${conversationId}/messages`,
      data
    );
  },

  async updateConversation(
    conversationId: string,
    data: {
      status?: ConversationStatus;
      priority?: ConversationPriority;
      assignedToId?: string | null;
      tags?: string[];
    }
  ): Promise<{ success: boolean }> {
    return apiClient.patch<{ success: boolean }>(
      `/api/v1/inbox/conversations/${conversationId}`,
      data
    );
  },

  async getSavedReplies(): Promise<SavedReply[]> {
    try {
      return await apiClient.get<SavedReply[]>('/api/v1/inbox/saved-replies');
    } catch {
      return [];
    }
  },
};
