'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { NotificationItem } from './notification-item';
import { EmptyState, Spinner } from '@voxera/ui';
import type { AppNotification } from '../../lib/api/notifications';

export interface NotificationListProps {
  notifications: AppNotification[];
  onRead?: (id: string) => void;
  onItemClick?: () => void;
  isLoading?: boolean;
}

export function NotificationList({
  notifications,
  onRead,
  onItemClick,
  isLoading = false,
}: NotificationListProps) {
  const { t } = useI18n();
  if (isLoading) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Spinner size="md" color="primary" />
      </div>
    );
  }

  if (notifications.length === 0) {
    return (
      <div className="p-4">
        <EmptyState
          title={t('ui.notificationsNotificationList.noNotifications')}
          description="You are caught up with all updates and team activities."
        />
      </div>
    );
  }

  return (
    <div className="divide-y divide-slate-100 overflow-y-auto max-h-80 dark:divide-slate-800">
      {notifications.map((notif) => (
        <NotificationItem
          key={notif.id}
          notification={notif}
          onRead={onRead}
          onClick={onItemClick}
        />
      ))}
    </div>
  );
}
