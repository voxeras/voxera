'use client';

import * as React from 'react';
import { useI18n } from '../../../lib/i18n/provider';

export interface ThreadsPreviewProps {
  accountName?: string;
  accountHandle?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
}

export function ThreadsPreview({
  accountHandle = 'account',
  profilePictureUrl,
  text,
  mediaUrls = [],
}: ThreadsPreviewProps) {
  const { t } = useI18n();
  const displayText = text;

  return (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white font-sans text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      <div className="flex gap-3 p-4">
        {/* Left Column: Avatar & Thread line */}
        <div className="flex flex-col items-center">
          <div className="relative">
            {profilePictureUrl ? (
              <img src={profilePictureUrl} alt={accountHandle} className="h-9 w-9 rounded-full object-cover" />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-900 font-bold text-xs text-white dark:bg-white dark:text-slate-900">
                {accountHandle.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="absolute -bottom-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-black text-[9px] text-white ring-1 ring-white dark:bg-white dark:text-black">
              +
            </div>
          </div>
          <div className="my-1.5 w-0.5 flex-1 bg-slate-200 dark:bg-slate-800" />
          <div className="h-4 w-4 rounded-full bg-slate-200 dark:bg-slate-800" />
        </div>

        {/* Right Column: Content */}
        <div className="flex-1 min-w-0 pb-1">
          {/* Header */}
          <div className="flex items-center justify-between">
            <span className="font-bold text-xs text-slate-900 dark:text-white">
              {accountHandle}
            </span>
            <div className="flex items-center gap-2 text-slate-400">
              <span className="text-[11px]">2h</span>
              <button type="button" className="hover:text-slate-600">
                <svg className="h-4 w-4" fill="currentColor" viewBox="0 0 20 20">
                  <circle cx="5" cy="10" r="1.5" />
                  <circle cx="10" cy="10" r="1.5" />
                  <circle cx="15" cy="10" r="1.5" />
                </svg>
              </button>
            </div>
          </div>

          {/* Text */}
          <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-200">
            {displayText}
          </p>

          {/* Media Attachments */}
          {mediaUrls.length > 0 && (
            <div className="mt-2.5 overflow-hidden rounded-xl border border-slate-200 dark:border-slate-800">
              <div className="aspect-video w-full overflow-hidden bg-slate-900">
                <img src={mediaUrls[0]} alt={t('threadsPreview.threadsMedia')} className="h-full w-full object-cover" />
              </div>
            </div>
          )}

          {/* Interaction Icons */}
          <div className="mt-3 flex items-center gap-4 text-slate-800 dark:text-slate-200">
            {/* Heart */}
            <button type="button" className="hover:text-rose-500">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </button>

            {/* Comment */}
            <button type="button" className="hover:text-slate-600">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </button>

            {/* Repost */}
            <button type="button" className="hover:text-emerald-500">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </button>

            {/* Share */}
            <button type="button" className="hover:text-slate-600">
              <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth={1.8} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>

          {/* Counts */}
          <div className="mt-2 text-[11px] text-slate-400">
            <span>12 replies</span>
            <span> · </span>
            <span>84 likes</span>
          </div>
        </div>
      </div>
    </div>
  );
}
