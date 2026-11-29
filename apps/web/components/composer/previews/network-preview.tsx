'use client';

import * as React from 'react';

export function NetworkPreview({
  network,
  accountName = 'Account',
  accountHandle = 'account',
  profilePictureUrl,
  text,
  mediaUrls = [],
}: {
  network: string;
  accountName?: string;
  accountHandle?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  linkPreview?: { title: string; description: string; image?: string | null };
}) {
  return (
    <div className="mx-auto w-full max-w-[480px] overflow-hidden rounded-xl border border-slate-200 bg-white text-slate-900 shadow-sm dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100">
      <div className="border-b border-slate-100 px-4 py-3 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800">
        {network}
      </div>
      <div className="flex gap-3 p-4">
        {profilePictureUrl ? (
          <img src={profilePictureUrl} alt="" className="h-10 w-10 rounded-full object-cover" />
        ) : (
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-600 text-sm font-semibold text-white">
            {accountName.slice(0, 1).toUpperCase()}
          </div>
        )}
        <div className="min-w-0">
          <p className="text-sm font-semibold">{accountName}</p>
          <p className="text-xs text-slate-500">{accountHandle}</p>
          <p className="mt-2 whitespace-pre-wrap text-sm">{text || 'Write a post to preview it here.'}</p>
          {mediaUrls[0] ? <img src={mediaUrls[0]} alt="" className="mt-3 max-h-64 w-full rounded-lg object-cover" /> : null}
        </div>
      </div>
    </div>
  );
}
