'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useListeningStream, useListeningFeed } from '../../../../features/listening/hooks/use-listening';
import { ListeningFeed } from '../../../../features/listening/components/listening-feed';
import { ListeningInsights } from '../../../../features/listening/components/listening-insights';
import { listeningApi } from '../../../../lib/api/listening';
import { Button, Badge, Spinner } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { ApiClientError } from '@/lib/api/errors';

export default function StreamDetailPage() {
  const params = useParams();
  const router = useRouter();
  const streamId = params.streamId as string;

  const { data: stream, isLoading: isStreamLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useListeningStream(streamId);
  const { data: mentions = EMPTY_LIST, isLoading: isFeedLoading, refetch } = useListeningFeed({ streamId });
  const [searching, setSearching] = React.useState(false);
  const [searchNote, setSearchNote] = React.useState<string | null>(null);

  if (isStreamLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  // A failed request is not the same as "doesn't exist": only a 404 should say Not Found.
  if (loadFailed && !(loadError instanceof ApiClientError && loadError.statusCode === 404)) {
    return <QueryErrorState error={loadError} what="this listening stream" onRetry={() => retryLoad()} />;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => router.push('/listening')}>
              ← Streams
            </Button>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {stream?.name || 'Listening Stream'}
            </h1>
            <Badge variant="outline" size="sm">
              {mentions.length} matches
            </Badge>
          </div>
          {stream?.description && (
            <p className="text-xs text-slate-500 mt-1 pl-12"><T k={stream.description} /></p>
          )}
          {stream?.note ? (
            <p className="mt-2 max-w-2xl text-xs text-amber-700 dark:text-amber-300">{stream.note}</p>
          ) : null}
          {searchNote ? <p className="mt-2 text-xs text-slate-500">{searchNote}</p> : null}
        </div>
        <Button
          size="sm"
          disabled={searching}
          onClick={async () => {
            setSearching(true);
            setSearchNote(null);
            try {
              const result = await listeningApi.searchStream(streamId);
              setSearchNote(
                result.notes?.length
                  ? result.notes.join(' ')
                  : `Wrote ${result.written || 0} matches from official search or the data partner.`
              );
              await refetch();
            } catch (err: any) {
              setSearchNote(err.message || 'Search did not run.');
            } finally {
              setSearching(false);
            }
          }}
        >
          {searching ? 'Searching' : 'Run search'}
        </Button>
      </div>

      <ListeningInsights streamId={streamId} />

      <ListeningFeed mentions={mentions} isLoading={isFeedLoading} />
    </div>
  );
}
