import { apiClient } from './client';
import type {
  InboxConversation,
  InboxContact,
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
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<InboxConversation[]>('/api/v1/inbox/conversations', { params });
  },

  async getMessages(conversationId: string): Promise<InboxMessage[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<InboxMessage[]>(`/api/v1/inbox/conversations/${conversationId}/messages`);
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

  async bulkUpdate(data: {
    ids: string[];
    status?: ConversationStatus;
    assignedToUserId?: string | null;
    dueAt?: string | null;
  }): Promise<{ updated: string[]; failed: Array<{ id: string; message: string }> }> {
    return apiClient.post('/api/v1/inbox/conversations/bulk', data);
  },

  async updateConversation(
    conversationId: string,
    data: {
      status?: ConversationStatus;
      priority?: ConversationPriority;
      assignedToId?: string | null;
      assignedToUserId?: string | null;
      tags?: string[];
      notes?: string | string[];
      internalNotes?: string;
      dueAt?: string | null;
      presence?: { userId: string; name: string };
    }
  ): Promise<{
    success: boolean;
    internalNotes?: string;
    dueAt?: string | null;
    replyWarning?: string | null;
    replyingUserName?: string | null;
  }> {
    return apiClient.patch<{ success: boolean }>(
      `/api/v1/inbox/conversations/${conversationId}`,
      data
    );
  },

  async listContacts(): Promise<InboxContact[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<InboxContact[]>('/api/v1/inbox/contacts');
  },

  async updateContact(
    contactId: string,
    data: {
      stage?: InboxContact['stage'];
      company?: string | null;
      email?: string | null;
      tags?: string[];
      notes?: string[];
    }
  ): Promise<InboxContact> {
    return apiClient.patch<InboxContact>(`/api/v1/inbox/contacts/${contactId}`, data);
  },

  async getSavedReplies(): Promise<SavedReply[]> {
    // Errors propagate so the UI can show them instead of an empty or fake-success state.
    return apiClient.get<SavedReply[]>('/api/v1/inbox/saved-replies');
  },

  async createSavedReply(data: { shortcut: string; title: string; content: string }): Promise<SavedReply> {
    return apiClient.post<SavedReply>('/api/v1/inbox/saved-replies', data);
  },

  /** Three AI reply options (friendly / professional / brief). A person always reviews and sends. */
  async suggestReplies(conversationId: string): Promise<{ suggestions: Array<{ tone: 'friendly' | 'professional' | 'brief'; text: string }> }> {
    return apiClient.post(`/api/v1/inbox/conversations/${conversationId}/suggestions`);
  },

  async draftReply(conversationId: string): Promise<{ text: string }> {
    return apiClient.post<{ text: string }>(`/api/v1/inbox/conversations/${conversationId}/draft`);
  },

  async setCommentHidden(conversationId: string, hidden: boolean): Promise<{ hidden: boolean }> {
    return apiClient.post<{ hidden: boolean }>(`/api/v1/inbox/conversations/${conversationId}/visibility`, { hidden });
  },
};
