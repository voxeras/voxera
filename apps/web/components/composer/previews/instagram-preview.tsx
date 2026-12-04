'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';

export interface InstagramPreviewProps {
  accountName?: string;
  accountHandle?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  mode?: 'feed' | 'reel';
}

export function InstagramPreview({
  accountName = 'Account',
  accountHandle = 'account',
  profilePictureUrl,
  text,
  mediaUrls = [],
  mode = 'feed',
}: InstagramPreviewProps) {
  const { t } = useI18n();
  const [activeMediaIndex, setActiveMediaIndex] = React.useState(0);
  const [isExpanded, setIsExpanded] = React.useState(false);

  const displayText = text;

  if (mode === 'reel') {
    return (
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-3xl border-4 border-slate-800 bg-slate-950 font-sans text-white shadow-2xl">
        {/* Media Background */}
        {mediaUrls.length > 0 ? (
          <img src={mediaUrls[0]} alt={t('instagramPreview.reelMedia')} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-purple-900 via-pink-800 to-amber-700 p-6 text-center">
            <span className="text-xs font-semibold text-white/80">
              <T k="ui.previewsInstagramPreview.reelsVideoVisualPreview" />
            </span>
          </div>
        )}

        {/* Top Controls */}
        <div className="absolute top-3 left-0 right-0 flex items-center justify-between px-4 text-xs font-bold text-white drop-shadow-md">
          <span><T k="ui.previewsInstagramPreview.reels" /></span>
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
          </svg>
        </div>

        {/* Right Action Icons Column */}
        <div className="absolute right-3 bottom-14 flex flex-col items-center gap-4 text-white drop-shadow-md">
          {/* Like */}
          <button type="button" className="flex flex-col items-center gap-1">
            <div className="rounded-full bg-black/20 p-2 backdrop-blur-xs">
              <svg className="h-6 w-6 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </div>
            <span className="text-[10px] font-bold">0</span>
          </button>

          {/* Comment */}
          <button type="button" className="flex flex-col items-center gap-1">
            <div className="rounded-full bg-black/20 p-2 backdrop-blur-xs">
              <svg className="h-6 w-6 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </div>
            <span className="text-[10px] font-bold">0</span>
          </button>

          {/* Share */}
          <button type="button" className="flex flex-col items-center gap-1">
            <div className="rounded-full bg-black/20 p-2 backdrop-blur-xs">
              <svg className="h-6 w-6 fill-none stroke-current stroke-2" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </div>
            <span className="text-[10px] font-bold">0</span>
          </button>

          {/* Music Disc */}
          <div className="mt-1 h-7 w-7 rounded-full border border-white/60 bg-slate-800 ring-2 ring-white/20" />
        </div>

        {/* Bottom Details */}
        <div className="absolute left-3 right-16 bottom-3 space-y-1.5 drop-shadow-md">
          <div className="flex items-center gap-2">
            {profilePictureUrl ? (
              <img src={profilePictureUrl} alt={accountHandle} className="h-7 w-7 rounded-full object-cover border border-white/80" />
            ) : (
              <div className="flex h-7 w-7 items-center justify-center rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 text-[10px] font-bold text-white">
                {accountHandle.charAt(0).toUpperCase()}
              </div>
            )}
            <span className="text-xs font-bold">{accountHandle}</span>
            <span className="rounded-md border border-white/40 bg-white/20 px-2 py-0.5 text-[10px] font-semibold">
              <T k="ui.previewsInstagramPreview.follow" />
            </span>
          </div>

          <p className="text-[11px] leading-tight text-white/90 line-clamp-2">
            {displayText}
          </p>

          <div className="flex items-center gap-1.5 text-[10px] text-white/80">
            <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
              <path d="M18 3a1 1 0 00-1.196-.98l-10 2A1 1 0 006 5v9.114A4.369 4.369 0 005 14c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V7.82l8-1.6v5.894A4.37 4.37 0 0015 12c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V3z" />
            </svg>
            <span className="truncate">Original audio · {accountHandle}</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white font-sans text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      {/* Feed Header */}
      <div className="flex items-center justify-between p-3">
        <div className="flex items-center gap-2.5">
          <div className="rounded-full bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 p-[2px]">
            {profilePictureUrl ? (
              <img
                src={profilePictureUrl}
                alt={accountHandle}
                className="h-8 w-8 rounded-full border-2 border-white object-cover dark:border-slate-900"
              />
            ) : (
              <div className="flex h-8 w-8 items-center justify-center rounded-full bg-slate-900 font-bold text-xs text-white dark:bg-white dark:text-slate-900">
                {accountHandle.charAt(0).toUpperCase()}
              </div>
            )}
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold leading-tight text-slate-900 dark:text-white">
              {accountHandle}
            </span>
            <span className="text-[10px] text-slate-400">{accountName}</span>
          </div>
        </div>

        <button type="button" className="text-slate-400 hover:text-slate-600">
          <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
            <circle cx="5" cy="10" r="1.5" />
            <circle cx="10" cy="10" r="1.5" />
            <circle cx="15" cy="10" r="1.5" />
          </svg>
        </button>
      </div>

      {/* Media Viewport */}
      <div className="relative aspect-square w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
        {mediaUrls.length > 0 ? (
          <img
            src={mediaUrls[activeMediaIndex] || mediaUrls[0]}
            alt={t('instagramPreview.instagramPost')}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-tr from-amber-100 via-pink-100 to-purple-100 p-6 text-center dark:from-slate-900 dark:via-purple-950/40 dark:to-slate-900">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-yellow-400 via-pink-500 to-purple-600 text-white shadow-md">
              <svg className="h-6 w-6" fill="currentColor" viewBox="0 0 24 24">
                <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
              </svg>
            </div>
            <span className="mt-2 text-xs font-bold text-slate-700 dark:text-slate-300">
              <T k="ui.previewsInstagramPreview.instagramPostPreview" />
            </span>
            <span className="text-[11px] text-slate-400">
              <T k="ui.previewsInstagramPreview.attachMediaToSeeThe" />
            </span>
          </div>
        )}

        {/* Carousel Multi-dot indicator */}
        {mediaUrls.length > 1 && (
          <div className="absolute bottom-3 left-0 right-0 flex justify-center gap-1">
            {mediaUrls.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setActiveMediaIndex(i)}
                className={`h-1.5 rounded-full transition-all ${
                  activeMediaIndex === i ? 'w-4 bg-white' : 'w-1.5 bg-white/60'
                }`}
              />
            ))}
          </div>
        )}
      </div>

      {/* Action Bar */}
      <div className="p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4 text-slate-800 dark:text-slate-200">
            {/* Heart */}
            <button type="button" className="hover:text-red-500">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z" />
              </svg>
            </button>
            {/* Comment */}
            <button type="button" className="hover:text-slate-600">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
              </svg>
            </button>
            {/* Share */}
            <button type="button" className="hover:text-slate-600">
              <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
              </svg>
            </button>
          </div>

          {/* Bookmark */}
          <button type="button" className="text-slate-800 hover:text-slate-600 dark:text-slate-200">
            <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" d="M5 5a2 2 0 012-2h10a2 2 0 012 2v16l-7-3.5L5 21V5z" />
            </svg>
          </button>
        </div>

        <div className="mt-2 text-xs font-bold text-slate-900 dark:text-white">
          0 likes
        </div>

        {/* Caption */}
        <div className="mt-1 text-xs text-slate-800 dark:text-slate-200">
          <span className="font-bold text-slate-900 dark:text-white mr-1.5">
            {accountHandle}
          </span>
          <span className={isExpanded ? '' : 'line-clamp-2'}>
            {displayText}
          </span>
          {displayText.length > 80 && !isExpanded && (
            <button
              type="button"
              onClick={() => setIsExpanded(true)}
              className="text-slate-400 hover:underline ml-1"
            >
              <T k="ui.previewsInstagramPreview.more" />
            </button>
          )}
        </div>

        {/* Comment Link & Time */}
        <div className="mt-1.5 text-[11px] text-slate-400">
          <div><T k="ui.previewsInstagramPreview.noCommentsYet" /></div>
        </div>
      </div>
    </div>
  );
}
