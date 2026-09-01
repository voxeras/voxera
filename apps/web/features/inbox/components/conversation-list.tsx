'use client';

import * as React from 'react';
import { ConversationItem } from './conversation-item';
import { EmptyState, Spinner } from '@voxera/ui';
import type { InboxConversation } from '../types/inbox.types';

export interface ConversationListProps {
  conversations: InboxConversation[];
  selectedId?: string | null;
  onSelect: (conv: InboxConversation) => void;
  isLoading?: boolean;
}

export function ConversationList({
  conversations,
  selectedId,
  onSelect,
  isLoading = false,
}: ConversationListProps) {
  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="md" color="primary" />
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="p-6">
        <EmptyState
          title="Inbox Zero"
          description="All customer messages and inquiries for this view have been resolved."
        />
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80 max-h-[calc(100vh-220px)]">
      {conversations.map((conv) => (
        <ConversationItem
          key={conv.id}
          conversation={conv}
          isSelected={selectedId === conv.id}
          onSelect={() => onSelect(conv)}
        />
      ))}
    </div>
  );
}
