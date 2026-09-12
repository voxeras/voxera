'use client';

import * as React from 'react';
import Link from 'next/link';
import { ProviderBadge, PublicationStatusBadge, EmptyState } from '@voxera/ui';

export interface UpcomingPostsProps {
  publications: any[];
}

export function UpcomingPosts({ publications }: UpcomingPostsProps) {
  if (publications.length === 0) {
    return (
      <EmptyState
        title="No scheduled posts"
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
    <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
      {publications.map((pub) => {
        const preview = pub.platformContent?.text || pub.contentItemId?.content?.text || 'Post copy';
        const dateStr = pub.scheduledAtUtc ? new Date(pub.scheduledAtUtc).toLocaleString() : 'Queued';

        return (
          <div key={pub._id} className="flex items-center justify-between p-4 transition hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
            <div className="flex items-center gap-3 min-w-0">
              <ProviderBadge provider={pub.provider} />
              <div className="flex flex-col min-w-0">
                <span className="truncate text-xs font-semibold text-slate-900 dark:text-white max-w-sm">
                  {preview}
                </span>
                <span className="text-[11px] text-slate-400">{dateStr}</span>
              </div>
            </div>

            <PublicationStatusBadge status={pub.status} />
          </div>
        );
      })}

      <div className="p-3 text-center border-t border-slate-100 dark:border-slate-800">
        <Link href="/calendar" className="text-xs font-semibold text-primary-600 hover:text-primary-500 hover:underline">
          View All Queue Items →
        </Link>
      </div>
    </div>
  );
}
