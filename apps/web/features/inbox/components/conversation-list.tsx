'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { ConversationItem } from './conversation-item';
import { Button, EmptyState, Spinner } from '@voxera/ui';
import type { InboxConversation } from '../types/inbox.types';

export interface ConversationListProps {
  conversations: InboxConversation[];
  selectedId?: string | null;
  checkedIds?: string[];
  onToggleCheck?: (id: string) => void;
  members?: Array<{ userId: string; firstName?: string; lastName?: string; email?: string }>;
  onBulk?: (action: { status?: 'closed' | 'pending'; assignedToUserId?: string; dueAt?: string }) => void;
  bulkNote?: string | null;
  isLoading?: boolean;
  onSelect: (conv: InboxConversation) => void;
}

export function ConversationList({
  conversations,
  selectedId,
  checkedIds = [],
  onToggleCheck,
  members = [],
  onBulk,
  bulkNote,
  onSelect,
  isLoading = false,
}: ConversationListProps) {
  const { t } = useI18n();
  const [dueAt, setDueAt] = React.useState('');
  const [assigneeId, setAssigneeId] = React.useState('');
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
          title={t('ui.componentsConversationList.inboxZero')}
          description="All customer messages and inquiries for this view have been resolved."
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {checkedIds.length > 0 && onBulk ? (
        <div className="space-y-2 border-b border-slate-200 p-3 dark:border-slate-800">
          <p className="text-xs text-slate-500">{checkedIds.length} selected</p>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" type="button" onClick={() => onBulk({ status: 'closed' })}>
              <T k="common.close" />
            </Button>
            <input
              type="datetime-local"
              value={dueAt}
              onChange={(event) => setDueAt(event.target.value)}
              className="rounded-lg border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
            />
            <Button
              size="sm"
              variant="outline"
              type="button"
              disabled={!dueAt}
              onClick={() => onBulk({ status: 'pending', dueAt: new Date(dueAt).toISOString() })}
            >
              <T k="ui.componentsConversationList.snooze" />
            </Button>
          </div>
          <div className="flex gap-2">
            <select
              value={assigneeId}
              onChange={(event) => setAssigneeId(event.target.value)}
              className="min-w-0 flex-1 rounded-lg border border-slate-200 bg-transparent px-2 py-1 text-xs dark:border-slate-700"
            >
              <option value=""><T k="ui.componentsConversationList.assignee" /></option>
              {members.map((member) => (
                <option key={member.userId} value={member.userId}>
                  {`${member.firstName || ''} ${member.lastName || ''}`.trim() || member.email || member.userId}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              variant="outline"
              type="button"
              disabled={!assigneeId}
              onClick={() => onBulk({ assignedToUserId: assigneeId })}
            >
              <T k="ui.componentsConversationList.assign" />
            </Button>
          </div>
          {bulkNote ? <p className="text-xs text-slate-500">{bulkNote}</p> : null}
        </div>
      ) : null}
      <div className="divide-y divide-slate-100 overflow-y-auto dark:divide-slate-800/80 max-h-[calc(100vh-220px)]">
        {conversations.map((conv) => (
          <ConversationItem
            key={conv.id}
            conversation={conv}
            isSelected={selectedId === conv.id}
            checked={checkedIds.includes(conv.id)}
            onToggleCheck={onToggleCheck ? () => onToggleCheck(conv.id) : undefined}
            onSelect={() => onSelect(conv)}
          />
        ))}
      </div>
    </div>
  );
}
