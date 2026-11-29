'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@voxera/ui';
import { YoutubeStudioProvider, useYoutubeStudio } from '../../../components/youtube/studio-context';

const tabs = [
  { href: '/youtube', label: 'Channel' },
  { href: '/youtube/content', label: 'Content' },
  { href: '/youtube/playlists', label: 'Playlists' },
  { href: '/youtube/comments', label: 'Comments' },
  { href: '/youtube/analytics', label: 'Analytics' },
  { href: '/youtube/captions', label: 'Captions' },
  { href: '/youtube/customization', label: 'Customization' },
  { href: '/youtube/live', label: 'Live' },
  { href: '/youtube/more', label: 'More' },
];

function StudioFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { accounts, accountId, setAccountId } = useYoutubeStudio();

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="nav.youtube" /></h1>
          <p className="mt-1 text-sm text-slate-500"><T k="ui.youtube.manageTheConnectedChannelWith" /></p>
        </div>
        <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          <T k="ui.youtube.channel" />
          <select
            className="mt-1 block h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
          >
            {accounts.map((account) => (
              <option key={account._id} value={account._id}>
                {account.displayName || account.username}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex gap-2 overflow-x-auto border-b border-slate-200 pb-2 dark:border-slate-800">
        {tabs.map((tab) => {
          const active = tab.href === '/youtube' ? pathname === '/youtube' : pathname.startsWith(tab.href);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              className={cn(
                'whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition',
                active
                  ? 'bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              )}
            >
              <T k={tab.label} />
            </Link>
          );
        })}
      </div>
      <div>{children}</div>
    </div>
  );
}

export default function YoutubeLayout({ children }: { children: React.ReactNode }) {
  return (
    <YoutubeStudioProvider>
      <StudioFrame>{children}</StudioFrame>
    </YoutubeStudioProvider>
  );
}
