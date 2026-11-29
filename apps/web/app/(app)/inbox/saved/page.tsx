'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useSavedReplies } from '../../../../features/inbox/hooks/use-inbox';
import type { SavedReply } from '../../../../features/inbox/types/inbox.types';
import { Button, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function SavedRepliesPage() {
  const { t } = useI18n();
  const router = useRouter();
  const { data: savedReplies = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useSavedReplies();

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push('/inbox')}>
            ← Back to Inbox
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              <T k="ui.inboxSaved.savedCannedResponses" />
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              <T k="ui.inboxSaved.createAndManageTemplatedMacros" />
            </p>
          </div>
        </div>

        <Button variant="default" size="sm" className="font-semibold shadow-xs">
          + New Saved Reply
        </Button>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your saved replies" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-48 items-center justify-center">
          <Spinner size="md" color="primary" />
        </div>
      ) : savedReplies.length === 0 ? (
        <EmptyState
          title={t('ui.inboxSaved.noSavedReplies')}
          description="Create your first canned response to quickly answer frequent customer inquiries."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {savedReplies.map((reply: SavedReply) => (
            <div
              key={reply.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    <T k={reply.title} />
                  </h3>
                  <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] font-bold text-primary-600 dark:bg-slate-800 dark:text-primary-400">
                    {reply.shortcut}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-3">
                  {reply.content}
                </p>
              </div>

              <div className="mt-4 flex justify-end gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Button variant="outline" size="sm" className="text-xs">
                  <T k="common.edit" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
