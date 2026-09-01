import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { inboxApi } from '../../../lib/api/inbox';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { queryKeys } from '../../../lib/query/query-keys';
import type { ConversationStatus, ConversationPriority, SavedReply } from '../types/inbox.types';

export function useConversations(filters: Record<string, unknown> = {}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.inbox.list(orgId, wsId, filters),
    queryFn: () => inboxApi.listConversations(filters),
    enabled: Boolean(orgId),
  });
}

export function useConversationMessages(conversationId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.inbox.messages(orgId, wsId, conversationId),
    queryFn: () => inboxApi.getMessages(conversationId),
    enabled: Boolean(orgId && conversationId),
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({
      conversationId,
      content,
      isInternalNote,
    }: {
      conversationId: string;
      content: string;
      isInternalNote?: boolean;
    }) => inboxApi.sendMessage(conversationId, { content, isInternalNote }),
    onSuccess: (_, { conversationId }) => {
      queryClient.invalidateQueries({
        queryKey: queryKeys.inbox.messages(orgId, wsId, conversationId),
      });
      queryClient.invalidateQueries({
        queryKey: ['organizations', orgId, 'workspaces', wsId, 'inbox', 'conversations'],
      });
    },
  });
}

export function useUpdateConversation() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({
      conversationId,
      data,
    }: {
      conversationId: string;
      data: {
        status?: ConversationStatus;
        priority?: ConversationPriority;
        assignedToId?: string | null;
        tags?: string[];
      };
    }) => inboxApi.updateConversation(conversationId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ['organizations', orgId, 'workspaces', wsId, 'inbox', 'conversations'],
      });
    },
  });
}

export function useSavedReplies() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<SavedReply[]>({
    queryKey: queryKeys.inbox.savedReplies(orgId, wsId),
    queryFn: () => inboxApi.getSavedReplies(),
    enabled: Boolean(orgId),
  });
}
