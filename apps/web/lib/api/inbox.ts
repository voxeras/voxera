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
      // Mock fallback data for engagement workflows
      return [
        {
          id: 'conv-1',
          provider: 'instagram',
          socialAccountName: 'Voxera HQ (@voxera)',
          customer: {
            id: 'cust-1',
            name: 'Sarah Connor',
            handle: '@sarah_c',
            avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=150',
            email: 'sarah@skynet-resistance.org',
            tags: ['VIP Client', 'Beta Tester'],
            notes: ['Interested in enterprise SSO and team seats.'],
          },
          lastMessage: 'Is there support for scheduled LinkedIn document carousels in Phase 6?',
          lastMessageAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
          status: 'open',
          priority: 'high',
          unread: true,
          assignedTo: { id: 'agent-1', name: 'Alex Johnson' },
          tags: ['Feature Request', 'VIP'],
        },
        {
          id: 'conv-2',
          provider: 'twitter',
          socialAccountName: 'Voxera Devs (@voxera_dev)',
          customer: {
            id: 'cust-2',
            name: 'David Miller',
            handle: '@dave_miller_ai',
            tags: ['Developer'],
            notes: [],
          },
          lastMessage: 'Awesome response speed! The new universal scheduler rocks.',
          lastMessageAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(),
          status: 'resolved',
          priority: 'medium',
          unread: false,
          assignedTo: null,
          tags: ['Praise'],
        },
        {
          id: 'conv-3',
          provider: 'linkedin',
          socialAccountName: 'Voxera Technologies',
          customer: {
            id: 'cust-3',
            name: 'Elena Rostova',
            handle: 'Elena Rostova, VP Growth',
            email: 'elena@growthventures.io',
            tags: ['Enterprise Prospect'],
            notes: ['Requested custom SLA and dedicated IP for webhook delivery.'],
          },
          lastMessage: 'Can we schedule a call to review the enterprise multi-workspace model?',
          lastMessageAt: new Date(Date.now() - 1000 * 60 * 60 * 5).toISOString(),
          status: 'pending',
          priority: 'urgent',
          unread: false,
          assignedTo: { id: 'agent-2', name: 'Maria Gomez' },
          tags: ['Sales', 'Enterprise'],
        },
      ];
    }
  },

  async getMessages(conversationId: string): Promise<InboxMessage[]> {
    try {
      return await apiClient.get<InboxMessage[]>(`/api/v1/inbox/conversations/${conversationId}/messages`);
    } catch {
      return [
        {
          id: 'msg-1',
          conversationId,
          senderType: 'customer',
          senderName: 'Sarah Connor',
          content: 'Hi Voxera team! Quick question regarding upcoming capabilities.',
          createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(),
        },
        {
          id: 'msg-2',
          conversationId,
          senderType: 'agent',
          senderName: 'Alex Johnson (Voxera Support)',
          content: 'Hello Sarah! Happy to assist. What can we look into for you today?',
          createdAt: new Date(Date.now() - 1000 * 60 * 20).toISOString(),
        },
        {
          id: 'msg-3',
          conversationId,
          senderType: 'agent',
          senderName: 'Alex Johnson',
          content: 'Checking internal roadmap for PDF multi-page document carousels.',
          isInternalNote: true,
          createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        },
        {
          id: 'msg-4',
          conversationId,
          senderType: 'customer',
          senderName: 'Sarah Connor',
          content: 'Is there support for scheduled LinkedIn document carousels in Phase 6?',
          createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
        },
      ];
    }
  },

  async sendMessage(
    conversationId: string,
    data: { content: string; isInternalNote?: boolean }
  ): Promise<InboxMessage> {
    try {
      return await apiClient.post<InboxMessage>(
        `/api/v1/inbox/conversations/${conversationId}/messages`,
        data
      );
    } catch {
      return {
        id: `msg-${Date.now()}`,
        conversationId,
        senderType: 'agent',
        senderName: 'You (Agent)',
        content: data.content,
        isInternalNote: data.isInternalNote,
        createdAt: new Date().toISOString(),
      };
    }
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
    try {
      return await apiClient.patch<{ success: boolean }>(
        `/api/v1/inbox/conversations/${conversationId}`,
        data
      );
    } catch {
      return { success: true };
    }
  },

  async getSavedReplies(): Promise<SavedReply[]> {
    try {
      return await apiClient.get<SavedReply[]>('/api/v1/inbox/saved-replies');
    } catch {
      return [
        {
          id: 'sr-1',
          shortcut: '/thanks',
          title: 'Thank You for Reaching Out',
          content: 'Thank you for contacting Voxera Support! We appreciate your feedback.',
        },
        {
          id: 'sr-2',
          shortcut: '/roadmap',
          title: 'Roadmap Status',
          content: 'This feature is currently scheduled on our upcoming release pipeline. Stay tuned!',
        },
      ];
    }
  },
};
