'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useI18n } from '../../../lib/i18n/provider';

export interface XPreviewProps {
  accountName?: string;
  accountHandle?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  linkPreview?: { title: string; description: string; image?: string | null };
}

export function XPreview({
  accountName = 'Account',
  accountHandle = 'account',
  profilePictureUrl,
  text,
  mediaUrls = [],
  linkPreview,
}: XPreviewProps) {
  const { t } = useI18n();
  const displayText = text;

  return (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white font-sans text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      {/* Post Wrapper */}
      <div className="p-3.5">
        <div className="flex gap-3">
          {/* Avatar */}
          {profilePictureUrl ? (
            <img
              src={profilePictureUrl}
              alt={accountName}
              className="h-10 w-10 shrink-0 rounded-full object-cover"
            />
          ) : (
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-black font-bold text-xs text-white dark:bg-white dark:text-black">
              {accountName.charAt(0)}
            </div>
          )}

          {/* Tweet Content Column */}
          <div className="flex-1 min-w-0">
            {/* Header Line */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 truncate">
                <span className="font-bold text-xs text-slate-900 dark:text-white truncate">
                  {accountName}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  @{accountHandle}
                </span>
                <span className="text-slate-400">·</span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">2h</span>
              </div>

              {/* X Logo */}
              <svg className="h-3.5 w-3.5 fill-current text-slate-900 dark:text-white" viewBox="0 0 24 24">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
              </svg>
            </div>

            {/* Tweet Copy */}
            <p className="mt-1 whitespace-pre-wrap text-xs leading-relaxed text-slate-900 dark:text-slate-100">
              {displayText}
            </p>

            {/* Media Attachment */}
            {mediaUrls.length > 0 && (
              <div className="mt-2.5 overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
                {mediaUrls.length === 1 ? (
                  <div className="aspect-video w-full overflow-hidden bg-slate-900">
                    <img src={mediaUrls[0]} alt={t('xPreview.tweetMedia')} className="h-full w-full object-cover" />
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-0.5">
                    {mediaUrls.slice(0, 4).map((url, i) => (
                      <div key={i} className="aspect-square w-full overflow-hidden">
                        <img src={url} alt={`Media ${i}`} className="h-full w-full object-cover" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* Link Preview Card */}
            {linkPreview && mediaUrls.length === 0 && (
              <div className="mt-2.5 overflow-hidden rounded-2xl border border-slate-200 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
                {linkPreview.image && (
                  <div className="aspect-video w-full overflow-hidden">
                    <img src={linkPreview.image} alt={linkPreview.title} className="h-full w-full object-cover" />
                  </div>
                )}
                <div className="p-2.5">
                  <span className="text-[10px] text-slate-400">
                    {linkPreview.description.replace(/^https?:\/\//, '').split('/')[0] || 'voxera.com'}
                  </span>
                  <h5 className="text-xs font-bold text-slate-900 line-clamp-1 dark:text-white">
                    <T k={linkPreview.title} />
                  </h5>
                </div>
              </div>
            )}

            {/* Action Bar */}
            <div className="mt-3 flex items-center justify-between text-slate-500 max-w-[360px] dark:text-slate-400">
              {/* Reply */}
              <button type="button" className="flex items-center gap-1.5 text-xs hover:text-sky-500">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
                </svg>
                <span className="text-[11px]">0</span>
              </button>

              {/* Repost */}
              <button type="button" className="flex items-center gap-1.5 text-xs hover:text-emerald-500">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                <span className="text-[11px]">0</span>
              </button>

              {/* Like */}
              <button type="button" className="flex items-center gap-1.5 text-xs hover:text-rose-500">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
                </svg>
                <span className="text-[11px]">0</span>
              </button>

              {/* Views */}
              <button type="button" className="flex items-center gap-1.5 text-xs hover:text-sky-500">
                <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
                <span className="text-[11px]">0</span>
              </button>

              {/* Bookmark & Share */}
              <div className="flex items-center gap-3">
                <button type="button" className="hover:text-sky-500">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
                  </svg>
                </button>
                <button type="button" className="hover:text-sky-500">
                  <svg className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
