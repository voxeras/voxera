'use client';

import * as React from 'react';
import Link from 'next/link';
import { Badge } from '@voxera/ui';
import type { AppNotification } from '../../lib/api/notifications';

export interface NotificationItemProps {
  notification: AppNotification;
  onRead?: (id: string) => void;
  onClick?: () => void;
}

export function NotificationItem({
  notification,
  onRead,
  onClick,
}: NotificationItemProps) {
  const { id, category, title, message, read, deepLink, createdAt } = notification;

  const content = (
    <div
      onClick={() => {
        if (!read && onRead) onRead(id);
        if (onClick) onClick();
      }}
      className={`group flex items-start gap-3 p-3.5 transition hover:bg-slate-50 dark:hover:bg-slate-800/40 ${
        !read ? 'bg-primary-50/40 dark:bg-primary-950/20' : ''
      }`}
    >
      <div className="mt-0.5">
        <Badge
          variant={
            category === 'approval'
              ? 'warning'
              : category === 'publication'
              ? 'success'
              : category === 'security'
              ? 'error'
              : 'outline'
          }
          size="sm"
          className="capitalize text-[10px]"
        >
          {category}
        </Badge>
      </div>

      <div className="flex-1 space-y-0.5 min-w-0">
        <div className="flex items-center justify-between">
          <h4
            className={`truncate text-xs ${
              !read ? 'font-bold text-slate-900 dark:text-white' : 'font-medium text-slate-700 dark:text-slate-300'
            }`}
          >
            {title}
          </h4>
          <span className="text-[10px] text-slate-400">
            {new Date(createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
          {message}
        </p>
      </div>

      {!read && (
        <span className="h-2 w-2 rounded-full bg-primary-600 shrink-0 mt-1.5" />
      )}
    </div>
  );

  if (deepLink) {
    return <Link href={deepLink}>{content}</Link>;
  }

  return content;
}
