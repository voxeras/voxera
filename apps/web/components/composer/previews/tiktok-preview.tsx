'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useI18n } from '../../../lib/i18n/provider';

export interface TikTokPreviewProps {
  accountName?: string;
  accountHandle?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
}

export function TikTokPreview({
  accountHandle = 'account',
  profilePictureUrl,
  text,
  mediaUrls = [],
}: TikTokPreviewProps) {
  const { t } = useI18n();
  const displayText = text;

  return (
    <div className="relative mx-auto aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-3xl border-4 border-slate-800 bg-slate-950 font-sans text-white shadow-2xl">
      {/* Background Image / Video Visual */}
      {mediaUrls.length > 0 ? (
        <img src={mediaUrls[0]} alt={t('tiktokPreview.tikTokMedia')} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-b from-slate-900 via-neutral-900 to-black p-6 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-cyan-400 shadow-xl ring-2 ring-pink-500">
            <svg className="h-7 w-7 fill-current" viewBox="0 0 24 24">
              <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64c.298-.002.595.042.88.13V9.4a6.33 6.33 0 0 0-1-.08A6.34 6.34 0 0 0 3 15.66a6.34 6.34 0 0 0 10.86 4.43c.857-.84 1.408-1.93 1.56-3.11V8.71a8.29 8.29 0 0 0 4.17 1.43v-3.45z" />
            </svg>
          </div>
          <span className="mt-3 text-xs font-bold text-white/90"><T k="ui.previewsTiktokPreview.tiktokPreview" /></span>
          <span className="text-[11px] text-white/60"><T k="ui.previewsTiktokPreview.attachMediaForFullVisual" /></span>
        </div>
      )}

      {/* Top Header */}
      <div className="absolute top-4 left-0 right-0 flex items-center justify-center gap-4 text-xs font-bold text-white/80 drop-shadow-md">
        <span className="cursor-pointer"><T k="ui.previewsTiktokPreview.following" /></span>
        <span>|</span>
        <span className="font-extrabold text-white underline underline-offset-4"><T k="ui.previewsTiktokPreview.forYou" /></span>
      </div>

      {/* Right-Side Action Rail */}
      <div className="absolute right-3 bottom-14 flex flex-col items-center gap-4 text-white drop-shadow-lg">
        {/* Creator Avatar with + badge */}
        <div className="relative mb-2">
          {profilePictureUrl ? (
            <img src={profilePictureUrl} alt={accountHandle} className="h-10 w-10 rounded-full border-2 border-white object-cover" />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-gradient-to-tr from-cyan-400 to-pink-500 font-bold text-xs text-white border-2 border-white">
              {accountHandle.charAt(0).toUpperCase()}
            </div>
          )}
          <div className="absolute -bottom-1.5 left-1/2 flex h-4 w-4 -translate-x-1/2 items-center justify-center rounded-full bg-pink-500 font-bold text-[10px] text-white">
            +
          </div>
        </div>

        {/* Heart */}
        <div className="flex flex-col items-center gap-0.5">
          <button type="button" className="rounded-full bg-black/30 p-2 backdrop-blur-xs hover:text-pink-500">
            <svg className="h-6 w-6 fill-white" viewBox="0 0 24 24">
              <path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z" />
            </svg>
          </button>
          <span className="font-bold text-[10px]">0</span>
        </div>

        {/* Comment */}
        <div className="flex flex-col items-center gap-0.5">
          <button type="button" className="rounded-full bg-black/30 p-2 backdrop-blur-xs">
            <svg className="h-6 w-6 fill-white" viewBox="0 0 24 24">
              <path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z" />
            </svg>
          </button>
          <span className="font-bold text-[10px]">0</span>
        </div>

        {/* Bookmark */}
        <div className="flex flex-col items-center gap-0.5">
          <button type="button" className="rounded-full bg-black/30 p-2 backdrop-blur-xs">
            <svg className="h-6 w-6 fill-white" viewBox="0 0 24 24">
              <path d="M17 3H7c-1.1 0-2 .9-2 2v16l7-3 7 3V5c0-1.1-.9-2-2-2z" />
            </svg>
          </button>
          <span className="font-bold text-[10px]">0</span>
        </div>

        {/* Share */}
        <div className="flex flex-col items-center gap-0.5">
          <button type="button" className="rounded-full bg-black/30 p-2 backdrop-blur-xs">
            <svg className="h-6 w-6 fill-white" viewBox="0 0 24 24">
              <path d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81 1.66 0 3-1.34 3-3s-1.34-3-3-3-3 1.34 3 3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9c-1.66 0-3 1.34-3 3s1.34 3 3 3c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92 1.61 0 2.92-1.31 2.92-2.92s-1.31-2.92-2.92-2.92z" />
            </svg>
          </button>
          <span className="font-bold text-[10px]">0</span>
        </div>

        {/* Spinning Vinyl Record */}
        <div className="mt-1 h-8 w-8 rounded-full border-4 border-slate-700 bg-black ring-1 ring-white/20 animate-spin" style={{ animationDuration: '4s' }} />
      </div>

      {/* Bottom Description & Sound */}
      <div className="absolute left-3 right-16 bottom-3 space-y-1.5 drop-shadow-md">
        <span className="font-bold text-xs">@{accountHandle}</span>
        <p className="text-[11px] leading-tight text-white/90 line-clamp-2">
          {displayText}
        </p>
        <div className="flex items-center gap-1.5 text-[10px] text-white/80">
          <svg className="h-3 w-3 fill-current" viewBox="0 0 20 20">
            <path d="M18 3a1 1 0 00-1.196-.98l-10 2A1 1 0 006 5v9.114A4.369 4.369 0 005 14c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V7.82l8-1.6v5.894A4.37 4.37 0 0015 12c-1.657 0-3 .895-3 2s1.343 2 3 2 3-.895 3-2V3z" />
          </svg>
          <span className="truncate">♫ Original Sound - @{accountHandle}</span>
        </div>
      </div>
    </div>
  );
}
