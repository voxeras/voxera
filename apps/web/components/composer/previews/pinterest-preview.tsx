'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useI18n } from '../../../lib/i18n/provider';

export interface PinterestPreviewProps {
  accountName?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  linkPreview?: { title: string; description: string; image?: string | null };
}

export function PinterestPreview({
  accountName = 'Account',
  profilePictureUrl,
  text,
  mediaUrls = [],
  linkPreview,
}: PinterestPreviewProps) {
  const { t } = useI18n();
  const displayText = text;

  return (
    <div className="mx-auto w-full max-w-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-white font-sans text-slate-900 shadow-md dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      {/* Pin Visual */}
      <div className="group relative aspect-[3/4] w-full overflow-hidden bg-slate-100 dark:bg-slate-950">
        {mediaUrls.length > 0 ? (
          <img src={mediaUrls[0]} alt={t('pinterestPreview.pinMedia')} className="h-full w-full object-cover" />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-tr from-red-100 via-amber-50 to-pink-100 p-4 text-center dark:from-slate-900 dark:to-red-950/40">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E60023] text-white shadow-md">
              <svg className="h-5 w-5 fill-current" viewBox="0 0 24 24">
                <path d="M12 0a12 12 0 0 0-4.37 23.17c-.07-.98-.13-2.5.03-3.58l1.08-4.57s-.27-.55-.27-1.37c0-1.28.74-2.24 1.67-2.24.78 0 1.16.59 1.16 1.3 0 .79-.5 1.98-.77 3.08-.22.92.46 1.67 1.36 1.67 1.64 0 2.9-1.73 2.9-4.22 0-2.2-1.58-3.74-3.85-3.74-2.63 0-4.17 1.97-4.17 4.01 0 .79.3 1.64.68 2.1a.34.34 0 0 1 .08.33l-.26 1.05c-.04.16-.14.2-.32.12-1.2-.56-1.95-2.31-1.95-3.72 0-3.03 2.2-5.81 6.35-5.81 3.33 0 5.92 2.38 5.92 5.55 0 3.31-2.09 5.98-4.99 5.98-.97 0-1.89-.51-2.2-.11l-.6 2.29c-.22.84-.81 1.89-1.21 2.53A11.99 11.99 0 0 0 12 24c6.63 0 12-5.37 12-12S18.63 0 12 0z" />
              </svg>
            </div>
            <span className="mt-2 text-xs font-bold text-slate-800 dark:text-slate-200"><T k="ui.previewsPinterestPreview.pinterestPinPreview" /></span>
          </div>
        )}

        {/* Top Save Button Overlay */}
        <div className="absolute top-3 right-3">
          <button
            type="button"
            className="rounded-full bg-[#E60023] px-3.5 py-1.5 text-xs font-bold text-white shadow-md hover:bg-red-700"
          >
            <T k="common.save" />
          </button>
        </div>

        {/* Destination badge overlay on hover */}
        <div className="absolute bottom-3 left-3 rounded-full bg-white/90 px-2.5 py-1 text-[10px] font-semibold text-slate-800 shadow-sm backdrop-blur-xs dark:bg-black/80 dark:text-white">
          {linkPreview?.description?.replace(/^https?:\/\//, '').split('/')[0] || 'voxera.com'}
        </div>
      </div>

      {/* Pin Description */}
      <div className="p-3">
        <h4 className="font-bold text-xs leading-snug text-slate-900 line-clamp-2 dark:text-white">
          {displayText}
        </h4>

        {/* Profile line */}
        <div className="mt-2.5 flex items-center gap-2">
          {profilePictureUrl ? (
            <img src={profilePictureUrl} alt={accountName} className="h-6 w-6 rounded-full object-cover" />
          ) : (
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-slate-900 text-[10px] font-bold text-white dark:bg-white dark:text-slate-900">
              {accountName.charAt(0)}
            </div>
          )}
          <span className="font-semibold text-[11px] text-slate-700 dark:text-slate-300">
            {accountName}
          </span>
        </div>
      </div>
    </div>
  );
}
