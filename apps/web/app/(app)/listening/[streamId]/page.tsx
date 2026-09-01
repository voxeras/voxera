'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useListeningStream, useListeningFeed } from '../../../../features/listening/hooks/use-listening';
import { ListeningFeed } from '../../../../features/listening/components/listening-feed';
import { Button, Badge, Spinner } from '@voxera/ui';

export default function StreamDetailPage() {
  const params = useParams();
  const router = useRouter();
  const streamId = params.streamId as string;

  const { data: stream, isLoading: isStreamLoading } = useListeningStream(streamId);
  const { data: mentions = [], isLoading: isFeedLoading } = useListeningFeed({ streamId });

  if (isStreamLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={() => router.push('/app/listening/streams')}>
              ← Streams
            </Button>
            <h1 className="text-xl font-black text-slate-900 dark:text-white sm:text-2xl">
              {stream?.name || 'Listening Stream'}
            </h1>
            <Badge variant="outline" size="sm">
              {mentions.length} matches
            </Badge>
          </div>
          {stream?.description && (
            <p className="text-xs text-slate-500 mt-1 pl-12">{stream.description}</p>
          )}
        </div>
      </div>

      <ListeningFeed mentions={mentions} isLoading={isFeedLoading} />
    </div>
  );
}
