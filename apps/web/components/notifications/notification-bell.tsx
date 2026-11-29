'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Popover } from '@voxera/ui';
import { NotificationPanel } from './notification-panel';
import { useNotifications } from '../../lib/query/hooks/use-notifications';
import { useSSENotifications } from '../../lib/hooks/use-sse-notifications';
import { EMPTY_LIST } from '@/lib/query/empty';

export function NotificationBell() {
  const { t } = useI18n();
  useSSENotifications();
  const { data: notifications = EMPTY_LIST } = useNotifications();
  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <Popover
      trigger={
        <button
          type="button"
          aria-label={t('ui.notificationsNotificationBell.notifications')}
          className="relative flex h-9 w-9 items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800 transition"
        >
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.75}
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>

          {unreadCount > 0 && (
            <span className="absolute right-1.5 top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-primary-600 text-[9px] font-black text-white ring-2 ring-white dark:ring-slate-900 animate-pulse">
              {unreadCount > 9 ? '9+' : unreadCount}
            </span>
          )}
        </button>
      }
      align="right"
    >
      <NotificationPanel />
    </Popover>
  );
}
