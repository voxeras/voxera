'use client';

import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useLoadFailures } from '../../lib/query/query-client';
import { useI18n } from '../../lib/i18n/provider';

/** Visible, dismissible notice whenever any data on the page failed to load. */
export function LoadErrorBanner() {
  const { count, lastMessage, clear } = useLoadFailures();
  const queryClient = useQueryClient();
  const { t } = useI18n();
  if (count === 0) return null;

  return (
    <div
      role="alert"
      className="fixed bottom-4 left-1/2 z-50 flex w-[min(92vw,560px)] -translate-x-1/2 items-start gap-3 rounded-2xl border border-red-200 bg-white px-4 py-3 shadow-lg dark:border-red-900/60 dark:bg-slate-900"
    >
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-red-800 dark:text-red-300">{t('feedback.partialTitle')}</p>
        <p className="truncate text-xs text-ink/60">
          {t('feedback.partialHint')}
          {lastMessage ? ` ${lastMessage}` : ''}
        </p>
      </div>
      <button
        type="button"
        className="rounded-lg bg-red-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-red-500"
        onClick={() => {
          clear();
          queryClient.refetchQueries({ type: 'active', predicate: (query) => query.state.status === 'error' });
        }}
      >
        {t('feedback.tryAgain')}
      </button>
      <button type="button" aria-label={t('feedback.dismiss')} className="px-1 text-ink/40 hover:text-ink" onClick={clear}>
        ×
      </button>
    </div>
  );
}
