'use client';

import * as React from 'react';
import Link from 'next/link';
import { useListeningFeed, useListeningStreams } from '../../../features/listening/hooks/use-listening';
import { ListeningFeed } from '../../../features/listening/components/listening-feed';
import { Button, Select } from '@voxera/ui';

export default function ListeningMainPage() {
  const [streamId, setStreamId] = React.useState<string>('');
  const [sentiment, setSentiment] = React.useState<string>('all');

  const { data: streams = [] } = useListeningStreams();
  const { data: mentions = [], isLoading } = useListeningFeed({
    streamId: streamId || undefined,
    sentiment: sentiment !== 'all' ? sentiment : undefined,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Social Listening & Monitoring
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Real-time multi-platform brand mention stream, sentiment scoring, and competitor monitoring.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/listening/alerts">
            <Button variant="outline" size="sm" className="text-xs">
              Spike Alerts
            </Button>
          </Link>
          <Link href="/listening/streams">
            <Button variant="default" size="sm" className="font-semibold text-xs shadow-xs">
              Manage Streams
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <Select
            value={streamId}
            onChange={(e: any) => setStreamId(e.target.value)}
            options={[
              { value: '', label: 'All Listening Streams' },
              ...streams.map((s) => ({ value: s.id, label: s.name })),
            ]}
            className="w-56"
          />

          <Select
            value={sentiment}
            onChange={(e: any) => setSentiment(e.target.value)}
            options={[
              { value: 'all', label: 'All Sentiments' },
              { value: 'positive', label: '🟢 Positive Only' },
              { value: 'neutral', label: '⚪ Neutral' },
              { value: 'negative', label: '🔴 Negative' },
            ]}
            className="w-40"
          />
        </div>
      </div>

      {/* Live Mentions Feed */}
      <ListeningFeed mentions={mentions} isLoading={isLoading} />
    </div>
  );
}
