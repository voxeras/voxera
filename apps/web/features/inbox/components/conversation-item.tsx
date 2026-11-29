'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Avatar, Badge, ProviderBadge } from '@voxera/ui';
import type { InboxConversation } from '../types/inbox.types';
import type { SocialProviderType } from '@voxera/types';
import { fmt } from '../../../lib/i18n/format';

export interface ConversationItemProps {
  conversation: InboxConversation;
  isSelected?: boolean;
  checked?: boolean;
  onToggleCheck?: () => void;
  onSelect: () => void;
}

export function ConversationItem({
  conversation,
  isSelected = false,
  checked = false,
  onToggleCheck,
  onSelect,
}: ConversationItemProps) {
  const { customer, lastMessage, lastMessageAt, status, priority, unread, provider } =
    conversation;

  return (
    <div
      onClick={onSelect}
      className={`group relative flex cursor-pointer gap-3.5 border-b border-slate-100 p-4 transition dark:border-slate-800/80 ${
        isSelected
          ? 'bg-primary-50/70 dark:bg-primary-950/40'
          : 'hover:bg-slate-50/80 dark:hover:bg-slate-800/40'
      }`}
    >
      {onToggleCheck ? (
        <input
          type="checkbox"
          checked={checked}
          onClick={(event) => event.stopPropagation()}
          onChange={onToggleCheck}
          className="mt-1"
          aria-label={`Select ${customer.name}`}
        />
      ) : null}
      {/* Unread dot indicator */}
      {unread && (
        <span className="absolute left-1.5 top-5 h-2 w-2 rounded-full bg-primary-600 ring-2 ring-white dark:ring-slate-900" />
      )}

      {/* Avatar + Provider Overlay */}
      <div className="relative shrink-0">
        <Avatar name={customer.name} src={customer.avatar} size="md" />
        <div className="absolute -bottom-1 -right-1">
          <ProviderBadge provider={provider as SocialProviderType} size="sm" variant="compact" />
        </div>
      </div>

      {/* Content preview */}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex items-center justify-between gap-1">
          <span
            className={`truncate text-xs ${
              unread
                ? 'font-semibold text-slate-900 dark:text-white'
                : 'font-semibold text-slate-700 dark:text-slate-300'
            }`}
          >
            {customer.name}
          </span>
          <span className="shrink-0 text-[10px] text-slate-400">
            {fmt.time(lastMessageAt)}
          </span>
        </div>

        <p
          className={`line-clamp-2 text-xs leading-relaxed ${
            unread
              ? 'font-medium text-slate-900 dark:text-slate-200'
              : 'text-slate-500 dark:text-slate-400'
          }`}
        >
          {lastMessage}
        </p>

        <div className="flex items-center gap-1.5 pt-1">
          <Badge
            variant={
              status === 'open'
                ? 'primary'
                : status === 'pending'
                ? 'warning'
                : status === 'resolved'
                ? 'success'
                : 'outline'
            }
            size="sm"
            className="text-[10px] capitalize"
          >
            {status}
          </Badge>

          {conversation.slaDueAt ? <SlaBadge dueAt={conversation.slaDueAt} /> : null}

          {priority === 'urgent' && (
            <Badge variant="error" size="sm" className="text-[10px] uppercase">
              <T k="ui.componentsConversationItem.urgent" />
            </Badge>
          )}

          {conversation.tags?.slice(0, 1).map((t) => (
            <span
              key={t}
              className="truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {t}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Time left (or overdue) against the workspace's reply-time target. */
function SlaBadge({ dueAt }: { dueAt: string }) {
  const minutes = Math.round((new Date(dueAt).getTime() - Date.now()) / 60_000);
  const fmt = (m: number) => (m >= 120 ? `${Math.round(m / 60)}h` : `${m}m`);
  if (minutes < 0) {
    return <span className="rounded-md bg-red-100 px-1.5 py-0.5 text-[10px] font-semibold text-red-700 dark:bg-red-950/50 dark:text-red-300"><T k="ui.componentsConversationItem.overdue" />{' '}{fmt(-minutes)}</span>;
  }
  const soon = minutes <= 15;
  return (
    <span className={`rounded-md px-1.5 py-0.5 text-[10px] font-semibold ${soon ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
      <T k="ui.componentsConversationItem.replyIn" />{' '}{fmt(minutes)}
    </span>
  );
}
