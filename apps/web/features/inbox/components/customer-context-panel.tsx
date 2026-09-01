'use client';

import * as React from 'react';
import { Avatar, Badge, Button, Select } from '@voxera/ui';
import { useUpdateConversation } from '../hooks/use-inbox';
import type { InboxConversation, ConversationStatus, ConversationPriority } from '../types/inbox.types';

export interface CustomerContextPanelProps {
  conversation: InboxConversation;
  onClose?: () => void;
}

export function CustomerContextPanel({
  conversation,
  onClose,
}: CustomerContextPanelProps) {
  const updateMutation = useUpdateConversation();
  const { customer } = conversation;

  const handleStatusChange = async (status: ConversationStatus) => {
    try {
      await updateMutation.mutateAsync({
        conversationId: conversation.id,
        data: { status },
      });
    } catch (err: any) {
      alert(err.message || 'Failed to update status');
    }
  };

  const handlePriorityChange = async (priority: ConversationPriority) => {
    try {
      await updateMutation.mutateAsync({
        conversationId: conversation.id,
        data: { priority },
      });
    } catch (err: any) {
      alert(err.message || 'Failed to update priority');
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-slate-900 p-5 space-y-6 overflow-y-auto">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 pb-4 dark:border-slate-800">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Customer & Ticket Info
        </h3>
        {onClose && (
          <Button variant="ghost" size="sm" onClick={onClose} className="lg:hidden text-xs">
            ✕
          </Button>
        )}
      </div>

      {/* Profile summary */}
      <div className="flex items-center gap-3.5">
        <Avatar name={customer.name} src={customer.avatar} size="lg" />
        <div className="min-w-0">
          <h4 className="truncate text-sm font-bold text-slate-900 dark:text-white">
            {customer.name}
          </h4>
          <span className="truncate text-xs text-slate-400 font-mono block">
            {customer.handle}
          </span>
          {customer.email && (
            <span className="truncate text-xs text-slate-400 block">{customer.email}</span>
          )}
        </div>
      </div>

      {/* Ticket Controls */}
      <div className="space-y-3 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/40">
        <Select
          label="Conversation Status"
          value={conversation.status}
          onChange={(e: any) => handleStatusChange(e.target.value as ConversationStatus)}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'pending', label: 'Pending / Waiting' },
            { value: 'resolved', label: 'Resolved' },
            { value: 'closed', label: 'Closed' },
          ]}
        />

        <Select
          label="Priority"
          value={conversation.priority}
          onChange={(e: any) => handlePriorityChange(e.target.value as ConversationPriority)}
          options={[
            { value: 'low', label: 'Low' },
            { value: 'medium', label: 'Medium' },
            { value: 'high', label: 'High' },
            { value: 'urgent', label: 'Urgent' },
          ]}
        />
      </div>

      {/* Tags */}
      <div className="space-y-2">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Tags & Attributes
        </span>
        <div className="flex flex-wrap gap-1.5">
          {customer.tags?.map((tag) => (
            <Badge key={tag} variant="outline" size="sm">
              {tag}
            </Badge>
          ))}
        </div>
      </div>

      {/* Customer Notes */}
      {customer.notes?.length > 0 && (
        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
            Account Notes
          </span>
          <div className="space-y-1.5">
            {customer.notes.map((note, i) => (
              <div
                key={i}
                className="rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
              >
                {note}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
