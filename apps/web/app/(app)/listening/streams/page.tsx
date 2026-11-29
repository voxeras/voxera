'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import { useListeningStreams } from '../../../../features/listening/hooks/use-listening';
import { StreamBuilder } from '../../../../features/listening/components/stream-builder';
import { Button, Badge, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { fmt } from '../../../../lib/i18n/format';

export default function ListeningStreamsPage() {
  const { t } = useI18n();
  const { data: streams = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useListeningStreams();
  const [showCreate, setShowCreate] = React.useState(false);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Link href="/listening">
            <Button variant="ghost" size="sm">
              ← Back to Feed
            </Button>
          </Link>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              <T k="ui.listeningStreams.listeningStreams" />
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              <T k="ui.listeningStreams.configureSearchQueriesBrandTracking" />
            </p>
          </div>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={() => setShowCreate((prev) => !prev)}
          className="font-semibold shadow-xs"
        >
          {showCreate ? 'Close Form' : '+ New Stream'}
        </Button>
      </div>

      {showCreate && <StreamBuilder />}

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your listening streams" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : streams.length === 0 ? (
        <EmptyState
          title={t('ui.listeningStreams.noListeningStreams')}
          description="Create your first query stream to start tracking brand conversations."
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {streams.map((stream) => (
            <div
              key={stream.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <Badge variant={stream.isActive ? 'success' : 'outline'} size="sm">
                    {stream.isActive ? 'Active Stream' : 'Paused'}
                  </Badge>
                  <span className="text-[10px] text-slate-400 font-mono">
                    {fmt.number(stream.mentionsCount)} mentions
                  </span>
                </div>

                <div>
                  <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                    {stream.name}
                  </h3>
                  {stream.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                      <T k={stream.description} />
                    </p>
                  )}
                  {stream.note ? (
                    <p className="mt-2 text-xs text-amber-700 dark:text-amber-300">{stream.note}</p>
                  ) : null}
                </div>

                <div className="flex flex-wrap gap-1">
                  {stream.keywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300"
                    >
                      {kw}
                    </span>
                  ))}
                </div>

                {/* Sentiment Distribution Bar */}
                <div className="space-y-1">
                  <div className="flex justify-between text-[10px] font-semibold text-slate-400">
                    <span><T k="ui.listeningStreams.sentimentBreakdown" /></span>
                    <span>{stream.positivePct}% Pos / {stream.negativePct}% Neg</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 flex overflow-hidden">
                    <div style={{ width: `${stream.positivePct}%` }} className="bg-emerald-500" />
                    <div style={{ width: `${100 - stream.positivePct - stream.negativePct}%` }} className="bg-slate-300 dark:bg-slate-600" />
                    <div style={{ width: `${stream.negativePct}%` }} className="bg-rose-500" />
                  </div>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
                <Link href={`/listening/${stream.id}`} className="flex-1">
                  <Button variant="default" size="sm" className="w-full text-xs">
                    <T k="ui.listeningStreams.viewStreamFeed" />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
