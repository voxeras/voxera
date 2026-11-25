'use client';

import * as React from 'react';
import Link from 'next/link';
import { ProviderBadge, PublicationStatusBadge } from '@voxera/ui';

export interface CalendarEventCardProps {
  publication: any;
  onClick?: () => void;
  compact?: boolean;
}

export function CalendarEventCard({
  publication,
  onClick,
  compact = false,
}: CalendarEventCardProps) {
  const timeStr = publication.scheduledAtUtc
    ? new Date(publication.scheduledAtUtc).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  const previewText = publication.platformContent?.text || publication.contentItemId?.content?.text || 'Post';
  const contentId = typeof publication.contentItemId === 'object' ? publication.contentItemId?._id : publication.contentItemId;
  const href = contentId ? `/content/${contentId}` : '/compose';

  if (compact) {
    return (
      <Link
        href={href}
        draggable={publication.status === 'scheduled'}
        onDragStart={(event) => {
          if (publication.status !== 'scheduled') {
            event.preventDefault();
            return;
          }
          event.dataTransfer.setData('text/plain', publication._id);
          event.dataTransfer.effectAllowed = 'move';
        }}
        onClick={onClick}
        className="flex cursor-pointer items-center gap-1.5 rounded-md border border-slate-200 bg-white p-1 shadow-xs transition hover:border-primary-500 hover:shadow-xs dark:border-slate-800 dark:bg-slate-900"
        title={`${timeStr} - ${previewText}`}
      >
        <ProviderBadge provider={publication.provider} />
        <span className="text-[10px] font-bold text-slate-700 dark:text-slate-300">
          {timeStr}
        </span>
        <span className="truncate text-[10px] text-slate-500">
          {previewText}
        </span>
      </Link>
    );
  }

  return (
    <Link
      href={href}
      onClick={onClick}
      className="flex cursor-pointer flex-col gap-1.5 rounded-xl border border-slate-200 bg-white p-3 shadow-xs transition hover:border-primary-500 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <ProviderBadge provider={publication.provider} />
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            {timeStr}
          </span>
        </div>
        <PublicationStatusBadge status={publication.status} />
      </div>

      <p className="line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
        {previewText}
      </p>
    </Link>
  );
}
