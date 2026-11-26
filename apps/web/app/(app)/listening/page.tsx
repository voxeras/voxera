'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useListeningFeed, useListeningStreams } from '../../../features/listening/hooks/use-listening';
import { ListeningFeed } from '../../../features/listening/components/listening-feed';
import { Button, Select } from '@voxera/ui';
import { planUpgradeMessage } from '../../../lib/billing/plan-error';
import { EMPTY_LIST } from '@/lib/query/empty';

export default function ListeningMainPage() {
  const [streamId, setStreamId] = React.useState<string>('');
  const [sentiment, setSentiment] = React.useState<string>('all');

  const { data: streams = EMPTY_LIST, isError, error } = useListeningStreams();
  const { data: mentions = EMPTY_LIST, isLoading } = useListeningFeed({
    streamId: streamId || undefined,
    sentiment: sentiment !== 'all' ? sentiment : undefined,
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.listening" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Official search on YouTube, Reddit, Bluesky, Mastodon, and X when the token is scoped.
            News, Meta, and TikTok public mentions use a data partner when DATA_PARTNER_* is set; otherwise the stream stays empty and shows that note.
            Pinterest comments stay partner-only — this desk never invents a Pinterest comments client.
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

      {isError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          {planUpgradeMessage(error, 'Could not load listening.')}
        </div>
      ) : null}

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
