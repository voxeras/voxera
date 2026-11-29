'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import type { SocialProviderAccount } from '@voxera/types';
import { PROVIDER_COLORS, initials, providerLabel } from './provider-meta';

export function ComposeAccountPicker({
  accounts,
  selectedAccountIds,
  onToggleAccount,
}: {
  accounts: SocialProviderAccount[];
  selectedAccountIds: string[];
  onToggleAccount: (accountId: string) => void;
}) {
  const { t } = useI18n();
  return (
    <div className="flex items-center gap-3 overflow-x-auto px-5 py-3">
      <span className="shrink-0 text-xs font-semibold uppercase tracking-wider text-slate-400">
        <T k="ui.composeAccountPicker.postTo" />
      </span>
      <div className="flex items-center gap-2">
        {accounts.map((acc) => {
          const selected = selectedAccountIds.includes(acc._id);
          const name = acc.displayName || acc.username || 'Account';
          const color = PROVIDER_COLORS[acc.provider] || '#6366f1';
          return (
            <button
              key={acc._id}
              type="button"
              onClick={() => onToggleAccount(acc._id)}
              title={`${name} · ${providerLabel(acc.provider)}`}
              className={`relative h-12 w-12 shrink-0 rounded-full transition ${
                selected ? 'opacity-100' : 'opacity-40 grayscale hover:opacity-70 hover:grayscale-0'
              }`}
            >
              <span
                className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full bg-slate-200 text-sm font-semibold text-slate-700 ring-2 ring-offset-2 dark:bg-slate-800 dark:text-slate-200 dark:ring-offset-slate-950 ${
                  selected ? 'ring-indigo-600' : 'ring-transparent'
                }`}
              >
                {acc.profilePictureUrl ? (
                  <img src={acc.profilePictureUrl} alt="" className="h-full w-full object-cover" />
                ) : (
                  initials(name)
                )}
              </span>
              <span
                className="absolute -bottom-0.5 -right-0.5 flex h-5 w-5 items-center justify-center rounded-full text-[9px] font-bold text-white shadow-sm ring-2 ring-white dark:ring-slate-950"
                style={{ backgroundColor: color }}
              >
                {providerLabel(acc.provider).slice(0, 1)}
              </span>
            </button>
          );
        })}
        <Link
          href="/social"
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-dashed border-slate-300 text-lg text-slate-400 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700"
          title={t('ui.composeAccountPicker.connectAnotherAccount')}
        >
          +
        </Link>
      </div>
      {selectedAccountIds.length === 0 ? (
        <p className="hidden text-xs text-slate-500 sm:block"><T k="ui.composeAccountPicker.selectAtLeastOneSocial" /></p>
      ) : (
        <p className="hidden text-xs text-slate-400 sm:block">
          {selectedAccountIds.length} account{selectedAccountIds.length === 1 ? '' : 's'} selected
        </p>
      )}
    </div>
  );
}
