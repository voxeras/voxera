'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';

export interface FacebookPreviewProps {
  accountName?: string;
  accountHandle?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  linkPreview?: { title: string; description: string; image?: string | null };
}

export function FacebookPreview({
  accountName = 'Account',
  profilePictureUrl,
  text,
  mediaUrls = [],
  linkPreview,
}: FacebookPreviewProps) {
  const { t } = useI18n();
  const displayText = text;

  return (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white font-sans text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between p-3.5">
        <div className="flex items-center gap-2.5">
          {profilePictureUrl ? (
            <img
              src={profilePictureUrl}
              alt={accountName}
              className="h-10 w-10 rounded-full object-cover ring-1 ring-slate-200 dark:ring-slate-700"
            />
          ) : (
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#1877F2] font-bold text-sm text-white">
              {accountName.charAt(0)}
            </div>
          )}
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-bold text-xs leading-tight text-slate-900 hover:underline dark:text-white">
                {accountName}
              </span>
            </div>
            <div className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span><T k="ui.previewsFacebookPreview.justNow" /></span>
              <span>·</span>
              {/* Globe Public Icon */}
              <svg className="h-3 w-3 fill-current" viewBox="0 0 16 16">
                <path d="M8 0a8 8 0 1 0 0 16A8 8 0 0 0 8 0zm5.93 7H10.5a12.8 12.8 0 0 0-.9-4.3A6.5 6.5 0 0 1 13.93 7zM8 1.5c.78 1.43 1.37 3.32 1.5 5.5H6.5c.13-2.18.72-4.07 1.5-5.5zM2.07 7A6.5 6.5 0 0 1 6.4 2.7 12.8 12.8 0 0 0 5.5 7H2.07zm0 2H5.5c.1 1.53.43 3.03.9 4.3A6.5 6.5 0 0 1 2.07 9zm5.93 5.5c-.78-1.43-1.37-3.32-1.5-5.5h3c-.13 2.18-.72 4.07-1.5 5.5zm1.6-1.2c.47-1.27.8-2.77.9-4.3h3.43a6.5 6.5 0 0 1-4.33 4.3z" />
              </svg>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 text-slate-400">
          <button type="button" className="rounded-full p-1 hover:bg-slate-100 dark:hover:bg-slate-800">
            <svg className="h-5 w-5" fill="currentColor" viewBox="0 0 20 20">
              <circle cx="10" cy="5" r="1.5" />
              <circle cx="10" cy="10" r="1.5" />
              <circle cx="10" cy="15" r="1.5" />
            </svg>
          </button>
        </div>
      </div>

      {/* Post Text */}
      <div className="px-3.5 pb-3">
        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-800 dark:text-slate-200">
          {displayText}
        </p>
      </div>

      {/* Attached Media */}
      {mediaUrls.length > 0 && (
        <div className="w-full bg-slate-100 dark:bg-slate-950">
          {mediaUrls.length === 1 ? (
            <div className="relative aspect-video w-full overflow-hidden bg-slate-900">
              <img src={mediaUrls[0]} alt={t('facebookPreview.postMedia')} className="h-full w-full object-cover" />
            </div>
          ) : mediaUrls.length === 2 ? (
            <div className="grid grid-cols-2 gap-0.5">
              {mediaUrls.slice(0, 2).map((url, i) => (
                <div key={i} className="aspect-square w-full overflow-hidden">
                  <img src={url} alt={`Media ${i}`} className="h-full w-full object-cover" />
                </div>
              ))}
            </div>
          ) : mediaUrls.length === 3 ? (
            <div className="grid grid-cols-2 gap-0.5">
              <div className="row-span-2 aspect-square w-full overflow-hidden">
                <img src={mediaUrls[0]} alt={t('facebookPreview.media')} className="h-full w-full object-cover" />
              </div>
              <div className="aspect-video w-full overflow-hidden">
                <img src={mediaUrls[1]} alt={t('facebookPreview.media2')} className="h-full w-full object-cover" />
              </div>
              <div className="aspect-video w-full overflow-hidden">
                <img src={mediaUrls[2]} alt={t('facebookPreview.media3')} className="h-full w-full object-cover" />
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-0.5">
              {mediaUrls.slice(0, 4).map((url, i) => (
                <div key={i} className="relative aspect-square w-full overflow-hidden">
                  <img src={url} alt={`Media ${i}`} className="h-full w-full object-cover" />
                  {i === 3 && mediaUrls.length > 4 && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/60 font-bold text-lg text-white">
                      +{mediaUrls.length - 3}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Link Attachment Card (when no media attached) */}
      {linkPreview && mediaUrls.length === 0 && (
        <div className="border-t border-slate-100 bg-slate-50 dark:border-slate-800 dark:bg-slate-950">
          {linkPreview.image && (
            <div className="aspect-video w-full overflow-hidden">
              <img src={linkPreview.image} alt={linkPreview.title} className="h-full w-full object-cover" />
            </div>
          )}
          <div className="p-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
              {linkPreview.description.replace(/^https?:\/\//, '').split('/')[0] || 'VOXERA.IO'}
            </span>
            <h4 className="mt-0.5 text-xs font-bold text-slate-900 line-clamp-1 dark:text-white">
              <T k={linkPreview.title} />
            </h4>
            <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-2 dark:text-slate-400">
              <T k={linkPreview.description} />
            </p>
          </div>
        </div>
      )}

      {/* Stats Line */}
      <div className="flex items-center justify-between border-t border-slate-100 px-3.5 py-2 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        <div className="flex items-center gap-1.5">
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#1877F2] text-[9px] text-white">
            👍
          </span>
          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-[#FA383E] text-[9px] text-white">
            ❤️
          </span>
          <span className="font-semibold">0</span>
        </div>
        <div className="flex gap-2">
          <span>0 comments</span>
          <span>·</span>
          <span>0 shares</span>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="grid grid-cols-3 border-t border-slate-100 px-1 py-1 text-xs font-semibold text-slate-600 dark:border-slate-800 dark:text-slate-400">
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
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z" />
          </svg>
          <T k="ui.previewsFacebookPreview.share" />
        </button>
      </div>
    </div>
  );
}
