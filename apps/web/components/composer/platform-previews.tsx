'use client';

import * as React from 'react';
import { ProviderBadge } from '@voxera/ui';

export interface PlatformPreviewsProps {
  provider: string;
  accountName?: string;
  accountHandle?: string;
  text: string;
  mediaUrls?: string[];
  linkPreview?: { title: string; description: string; image?: string | null };
}

export function PlatformPreviews({
  provider,
  accountName = 'Voxera Brand',
  accountHandle = 'voxera_hq',
  text,
  mediaUrls = [],
  linkPreview,
}: PlatformPreviewsProps) {
  const displayText = text || 'Your post copy will appear here...';

  return (
    <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <ProviderBadge provider={provider} />
          <span className="text-xs font-semibold capitalize text-slate-700 dark:text-slate-300">
            {provider} Feed Preview
          </span>
        </div>
        <span className="text-[11px] text-slate-400">Desktop & Mobile Mock</span>
      </div>

      {/* Preview Card Body */}
      <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
        {/* Author Header */}
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary-600 font-bold text-xs text-white">
            {accountName.charAt(0)}
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {accountName}
            </span>
            <span className="text-[11px] text-slate-400">
              @{accountHandle} • Just now
            </span>
          </div>
        </div>

        {/* Text Content */}
        <p className="mt-3 whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-200">
          {displayText}
        </p>

        {/* Media Attachments Preview */}
        {mediaUrls.length > 0 && (
          <div className={`mt-3 grid gap-2 overflow-hidden rounded-lg ${mediaUrls.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {mediaUrls.map((url, idx) => (
              <div key={idx} className="relative aspect-video w-full overflow-hidden rounded-md bg-slate-200 dark:bg-slate-800">
                <img src={url} alt={`Media ${idx + 1}`} className="h-full w-full object-cover" />
              </div>
            ))}
          </div>
        )}

        {/* Link Preview */}
        {linkPreview && mediaUrls.length === 0 && (
          <div className="mt-3 overflow-hidden rounded-lg border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {linkPreview.image && (
              <div className="aspect-video w-full bg-slate-100 dark:bg-slate-800">
                <img src={linkPreview.image} alt={linkPreview.title} className="h-full w-full object-cover" />
              </div>
            )}
            <div className="p-3">
              <h5 className="text-xs font-bold text-slate-900 dark:text-white">{linkPreview.title}</h5>
              <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-500 dark:text-slate-400">{linkPreview.description}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
