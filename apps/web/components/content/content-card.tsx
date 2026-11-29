'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { ContentStatusBadge, Button } from '@voxera/ui';
import type { ContentItem } from '@voxera/types';
import { fmt } from '../../lib/i18n/format';

export interface ContentCardProps {
  item: ContentItem;
  onDelete?: (id: string) => void;
}

export function ContentCard({ item, onDelete }: ContentCardProps) {
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <ContentStatusBadge status={item.status} />
          <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
            v{item.currentVersion}
          </span>
        </div>

        <h4 className="truncate text-sm font-semibold text-slate-900 dark:text-white">
          <T k={item.title} />
        </h4>

        <p className="line-clamp-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {(item as any).content?.text || item.notes || 'No description provided'}
        </p>

        {item.tags && item.tags.length > 0 && (
          <div className="flex flex-wrap gap-1">
            {item.tags.map((t) => (
              <span key={t} className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                #{t}
              </span>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
          <span className="capitalize">{item.contentType}</span>
          <span>{fmt.date(item.createdAt)}</span>
        </div>
      </div>

      <div className="mt-4 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        <Link href={`/content/${item._id}`} className="flex-1">
          <Button variant="outline" size="sm" className="w-full text-xs">
            <T k="ui.contentContentCard.inspectDetails" />
          </Button>
        </Link>
        {onDelete && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(item._id)}
            className="text-xs text-error-600 hover:bg-error-50 dark:hover:bg-error-950/40"
          >
            <T k="common.delete" />
          </Button>
        )}
      </div>
    </div>
  );
}
