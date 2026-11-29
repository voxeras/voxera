'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import { ProviderBadge, PublicationStatusBadge, EmptyState } from '@voxera/ui';
import { fmt } from '../../lib/i18n/format';

export interface UpcomingPostsProps {
  publications: any[];
}

export function UpcomingPosts({ publications }: UpcomingPostsProps) {
  const { t } = useI18n();
  if (publications.length === 0) {
    return (
      <EmptyState
        title={t('ui.dashboardUpcomingPosts.noScheduledPosts')}
        description="Your upcoming scheduled publishing queue will appear here. Create a post to schedule content."
        action={
          <Link href="/compose">
            <span className="inline-flex items-center justify-center rounded-lg bg-primary-600 px-3 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-primary-500">
              + Schedule a Post
            </span>
          </Link>
        }
      />
    );
  }

  return (
    <div className="vx-card divide-y divide-line">
      {publications.map((pub) => {
        const preview = pub.platformContent?.text || pub.contentItemId?.content?.text || 'Post copy';
        const dateStr = pub.scheduledAtUtc ? fmt.dateTime(pub.scheduledAtUtc) : 'Queued';

        return (
          <div key={pub._id} className="flex items-center justify-between p-4 transition hover:bg-canvas">
            <div className="flex items-center gap-3 min-w-0">
              <ProviderBadge provider={pub.provider} />
              <div className="flex flex-col min-w-0">
                <span className="truncate text-xs font-semibold text-ink max-w-sm">
                  {preview}
                </span>
                <span className="text-[11px] text-ink/40">{dateStr}</span>
              </div>
            </div>

            <PublicationStatusBadge status={pub.status} />
          </div>
        );
      })}

      <div className="border-t border-line p-3 text-center">
        <Link href="/calendar" className="text-xs font-semibold text-primary-600 hover:text-primary-500 hover:underline">
          <T k="ui.dashboardUpcomingPosts.viewAllQueueItems" />
        </Link>
      </div>
    </div>
  );
}
