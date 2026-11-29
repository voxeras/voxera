'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { NotificationList } from './notification-list';
import { Button } from '@voxera/ui';
import {
  useNotifications,
  useMarkNotificationRead,
  useMarkAllNotificationsRead,
} from '../../lib/query/hooks/use-notifications';
import { EMPTY_LIST } from '@/lib/query/empty';

export interface NotificationPanelProps {
  onClose?: () => void;
}

export function NotificationPanel({ onClose }: NotificationPanelProps) {
  const [filter, setFilter] = React.useState<string>('all');
  const { data: notifications = EMPTY_LIST, isLoading } = useNotifications(
    filter === 'unread' ? { unreadOnly: true } : filter !== 'all' ? { category: filter } : undefined
  );

  const markReadMutation = useMarkNotificationRead();
  const markAllReadMutation = useMarkAllNotificationsRead();

  const filterTabs = [
    { id: 'all', label: 'All' },
    { id: 'unread', label: 'Unread' },
    { id: 'approval', label: 'Approvals' },
    { id: 'publication', label: 'Publications' },
  ];

  return (
    <div className="w-80 sm:w-96 rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-100 p-3.5 dark:border-slate-800">
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
          <T k="ui.notificationsNotificationBell.notifications" />
        </h3>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => markAllReadMutation.mutate()}
          isLoading={markAllReadMutation.isPending}
          className="text-[11px] text-primary-600 dark:text-primary-400 font-semibold"
        >
          <T k="ui.notificationsNotificationPanel.markAllAsRead" />
        </Button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-1 border-b border-slate-100 p-2 bg-slate-50/50 dark:border-slate-800 dark:bg-slate-950/30 overflow-x-auto">
        {filterTabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setFilter(t.id)}
            className={`whitespace-nowrap rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
              filter === t.id
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400'
            }`}
          >
            <T k={t.label} />
          </button>
        ))}
      </div>

      {/* List */}
      <NotificationList
        notifications={notifications}
        onRead={(id) => markReadMutation.mutate(id)}
        onItemClick={onClose}
        isLoading={isLoading}
      />
    </div>
  );
}
