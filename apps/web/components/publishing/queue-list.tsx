'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { ProviderBadge, PublicationStatusBadge, Button, EmptyState } from '@voxera/ui';
import { fmt } from '../../lib/i18n/format';

export interface QueueListProps {
  publications: any[];
  onCancel?: (publicationId: string) => void;
  onRetry?: (publicationId: string) => void;
  onPublishNow?: (publicationId: string) => void;
}

export function QueueList({
  publications,
  onCancel,
  onRetry,
  onPublishNow,
}: QueueListProps) {
  const { t } = useI18n();
  if (publications.length === 0) {
    return (
      <EmptyState
        title={t('ui.publishingQueueList.publishingQueueIsEmpty')}
        description="No posts are currently queued or scheduled. Create and schedule a post in the Composer to see it here."
      />
    );
  }

  return (
    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200/80 bg-white shadow-card dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
      {publications.map((pub) => {
        const previewText = pub.platformContent?.text || pub.contentItemId?.content?.text || 'Post copy';
        const scheduledTime = pub.scheduledAtUtc ? fmt.dateTime(pub.scheduledAtUtc) : 'Pending Immediate Queue';

        return (
          <div key={pub._id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3 min-w-0">
              <ProviderBadge provider={pub.provider} />
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-semibold capitalize text-slate-900 dark:text-white">
                    {pub.provider}{' '}<T k="ui.publishingQueueList.dispatch" />
                  </span>
                  <PublicationStatusBadge status={pub.status} />
                </div>
                <p className="mt-1 line-clamp-2 text-xs text-slate-600 dark:text-slate-300">
                  {previewText}
                </p>
                <span className="mt-1 text-[11px] text-slate-400">
                  <T k="ui.publishingQueueList.targetDispatch" />{' '}{scheduledTime}
                </span>
              </div>
            </div>

            {/* Action buttons */}
            <div className="flex items-center gap-2 shrink-0">
              {pub.status === 'failed' && onRetry && (
                <Button
                  variant="default"
                  size="sm"
                  onClick={() => onRetry(pub._id)}
                  className="text-xs"
                >
                  <T k="ui.publishingQueueList.retryDispatch" />
                </Button>
              )}
              {(pub.status === 'scheduled' || pub.status === 'queued') && onPublishNow && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onPublishNow(pub._id)}
                  className="text-xs"
                >
                  <T k="ui.publishingQueueList.publishNow" />
                </Button>
              )}
              {(pub.status === 'scheduled' || pub.status === 'queued') && onCancel && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onCancel(pub._id)}
                  className="text-xs text-error-600 hover:bg-error-50 dark:hover:bg-error-950/40"
                >
                  <T k="feedback.cancel" />
                </Button>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
