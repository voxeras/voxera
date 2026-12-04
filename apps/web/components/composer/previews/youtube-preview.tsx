'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';

export interface YouTubePreviewProps {
  accountName?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  mode?: 'community' | 'video';
}

export function YouTubePreview({
  accountName = 'Account',
  profilePictureUrl,
  text,
  mediaUrls = [],
  mode = 'community',
}: YouTubePreviewProps) {
  const { t } = useI18n();
  const displayText = text;

  if (mode === 'video') {
    return (
      <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white font-sans shadow-sm dark:border-slate-800 dark:bg-slate-900">
        {/* Video Player Mock */}
        <div className="relative aspect-video w-full overflow-hidden bg-black">
          {mediaUrls.length > 0 ? (
            <img src={mediaUrls[0]} alt={t('youtubePreview.youTubeVideoThumbnail')} className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full w-full flex-col items-center justify-center bg-slate-900 text-white">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-600 text-white shadow-lg">
                <svg className="h-6 w-6 fill-current translate-x-0.5" viewBox="0 0 24 24">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </div>
              <span className="mt-2 text-xs font-semibold text-slate-300"><T k="ui.previewsYoutubePreview.youtubeVideoPreview" /></span>
            </div>
          )}

          {/* YouTube Red Playback Bar */}
          <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/30">
            <div className="h-full w-1/3 bg-red-600" />
          </div>
          <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
            12:45
          </span>
        </div>

        {/* Video Info */}
        <div className="flex gap-3 p-3.5">
          {profilePictureUrl ? (
            <img src={profilePictureUrl} alt={accountName} className="h-9 w-9 shrink-0 rounded-full object-cover" />
          ) : (
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-red-600 font-bold text-xs text-white">
              {accountName.charAt(0)}
            </div>
          )}
          <div className="flex-1 min-w-0">
            <h4 className="font-bold text-xs text-slate-900 dark:text-white line-clamp-2">
              {displayText}
            </h4>
            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <span className="font-medium text-slate-700 dark:text-slate-300">{accountName}</span>
              <svg className="h-3 w-3 fill-current text-slate-400" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
              </svg>
              <span>·</span>
              <span>0 views</span>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white font-sans text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      {/* Community Header */}
      <div className="flex items-center justify-between p-3.5">
        <div className="flex items-center gap-2.5">
          {profilePictureUrl ? (
            <img
              src={profilePictureUrl}
              alt={accountName}
              className="h-9 w-9 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
            />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-red-600 font-bold text-xs text-white">
              {accountName.charAt(0)}
            </div>
          )}
          <div>
            <div className="flex items-center gap-1">
              <span className="font-bold text-xs text-slate-900 dark:text-white">
                {accountName}
              </span>
              <svg className="h-3 w-3 fill-current text-slate-400" viewBox="0 0 24 24">
                <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-2 15l-5-5 1.41-1.41L10 14.17l7.59-7.59L19 8l-9 9z" />
              </svg>
            </div>
            <span className="text-[11px] text-slate-400"><T k="ui.previewsFacebookPreview.justNow" /></span>
          </div>
        </div>

        <button type="button" className="text-slate-400 hover:text-slate-600">
          <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
            <circle cx="10" cy="5" r="1.5" />
            <circle cx="10" cy="10" r="1.5" />
            <circle cx="10" cy="15" r="1.5" />
          </svg>
        </button>
      </div>

      {/* Community Body */}
      <div className="px-3.5 pb-3">
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-200">
          {displayText}
        </p>
      </div>

      {/* Attached Media */}
      {mediaUrls.length > 0 && (
        <div className="aspect-video w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
          <img src={mediaUrls[0]} alt={t('youtubePreview.youTubeCommunityPostVisual')} className="h-full w-full object-cover" />
        </div>
      )}

      {/* Community Action Bar */}
      <div className="flex items-center justify-between border-t border-slate-100 px-3.5 py-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-4">
          {/* Like */}
          <button type="button" className="flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white">
            <svg className="h-4 w-4 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
            </svg>
            <span className="font-semibold text-[11px]">482</span>
          </button>

          {/* Dislike */}
          <button type="button" className="hover:text-slate-900 dark:hover:text-white">
            <svg className="h-4 w-4 fill-none stroke-current stroke-2 rotate-180" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
            </svg>
          </button>

          {/* Share */}
          <button type="button" className="hover:text-slate-900 dark:hover:text-white">
            <svg className="h-4 w-4 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
            </svg>
          </button>
        </div>

        {/* Comments Count */}
        <button type="button" className="flex items-center gap-1.5 hover:text-slate-900 dark:hover:text-white">
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <span className="font-semibold text-[11px]">0</span>
        </button>
      </div>
    </div>
  );
}
