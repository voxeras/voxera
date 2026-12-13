'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';

export interface LinkedInPreviewProps {
  accountName?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  linkPreview?: { title: string; description: string; image?: string | null };
}

export function LinkedInPreview({
  accountName = 'Account',
  profilePictureUrl,
  text,
  mediaUrls = [],
  linkPreview,
}: LinkedInPreviewProps) {
  const { t } = useI18n();
  const displayText = text;

  return (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white font-sans text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex items-start justify-between p-3.5 pb-2">
        <div className="flex items-start gap-2.5">
          {profilePictureUrl ? (
            <img
              src={profilePictureUrl}
              alt={accountName}
              className="h-11 w-11 rounded-sm object-cover ring-1 ring-slate-200 dark:ring-slate-700"
            />
          ) : (
            <div className="flex h-11 w-11 items-center justify-center rounded-sm bg-[#0A66C2] font-bold text-sm text-white">
              {accountName.charAt(0)}
            </div>
          )}
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs leading-tight text-slate-900 hover:underline dark:text-white">
                {accountName}
              </span>
              <span className="text-[10px] text-slate-400">· 1st</span>
            </div>
            <p className="text-[11px] text-slate-500 line-clamp-1 dark:text-slate-400">
              <T k="ui.previewsLinkedinPreview.nextGenSocialMediaPublishing" />
            </p>
            <div className="flex items-center gap-1 text-[10px] text-slate-400">
              <span>2h</span>
              <span>·</span>
              <svg className="h-3 w-3 fill-current" viewBox="0 0 16 16">
                <path d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zm5.93 7H10.5a12.8 12.8 0 0 0-.9-4.3A6.5 6.5 0 0 1 13.93 7zM8 1.5c.78 1.43 1.37 3.32 1.5 5.5H6.5c.13-2.18.72-4.07 1.5-5.5zM2.07 7A6.5 6.5 0 0 1 6.4 2.7 12.8 12.8 0 0 0 5.5 7H2.07zm0 2H5.5c.1 1.53.43 3.03.9 4.3A6.5 6.5 0 0 1 2.07 9zm5.93 5.5c-.78-1.43-1.37-3.32-1.5-5.5h3c-.13 2.18-.72 4.07-1.5 5.5zm1.6-1.2c.47-1.27.8-2.77.9-4.3h3.43a6.5 6.5 0 0 1-4.33 4.3z" />
              </svg>
            </div>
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

      {/* Content Copy */}
      <div className="px-3.5 pb-3">
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-200">
          {displayText}
        </p>
      </div>

      {/* Media Attachment */}
      {mediaUrls.length > 0 && (
        <div className="w-full bg-slate-100 dark:bg-slate-950">
          <div className="aspect-video w-full overflow-hidden">
            <img src={mediaUrls[0]} alt={t('linkedinPreview.linkedInPostMedia')} className="h-full w-full object-cover" />
          </div>
        </div>
      )}

      {/* Link Attachment Card */}
      {linkPreview && mediaUrls.length === 0 && (
        <div className="border-t border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
          {linkPreview.image && (
            <div className="aspect-video w-full overflow-hidden">
              <img src={linkPreview.image} alt={linkPreview.title} className="h-full w-full object-cover" />
            </div>
          )}
          <div className="p-3">
            <h4 className="text-xs font-bold text-slate-900 line-clamp-1 dark:text-white">
              <T k={linkPreview.title} />
            </h4>
            <span className="mt-0.5 block text-[10px] text-slate-400">
              {linkPreview.description.replace(/^https?:\/\//, '').split('/')[0] || 'voxera.com'}
            </span>
          </div>
        </div>
      )}

      {/* Stats Bar */}
      <div className="flex items-center justify-between border-t border-slate-100 px-3.5 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-1">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#0A66C2] text-[9px] text-white">
            👍
          </span>
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#6DAE43] text-[9px] text-white">
            👏
          </span>
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#DF704D] text-[9px] text-white">
            💡
          </span>
          <span className="font-semibold ml-1">0</span>
        </div>
        <div className="flex gap-2">
          <span>0 comments</span>
          <span>·</span>
          <span>0 reposts</span>
        </div>
      </div>

      {/* Action Bar */}
      <div className="grid grid-cols-4 border-t border-slate-100 px-1 py-1 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
        <button
          type="button"
          className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 10h4.764a2 2 0 011.789 2.894l-3.5 7A2 2 0 0115.263 21h-4.017c-.163 0-.326-.02-.485-.06L7 20m7-10V5a2 2 0 00-2-2h-.095c-.5 0-.905.405-.905.905 0 .714-.211 1.412-.608 2.006L7 11v9m7-10h-2M7 20H5a2 2 0 01-2-2v-6a2 2 0 012-2h2.5" />
          </svg>
          <T k="ui.bluesky.like" />
        </button>

        <button
          type="button"
          className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
          </svg>
          <T k="ui.previewsFacebookPreview.comment" />
        </button>

        <button
          type="button"
          className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          <T k="ui.bluesky.repost" />
        </button>

        <button
          type="button"
          className="flex items-center justify-center gap-1.5 rounded-lg py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
          </svg>
          <T k="ui.googleBusiness.send" />
        </button>
      </div>
    </div>
  );
}
