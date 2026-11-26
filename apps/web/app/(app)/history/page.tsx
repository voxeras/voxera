'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { usePublications } from '../../../lib/query/hooks/use-publications';
import { useLatestPostInsights } from '../../../lib/query/hooks/use-analytics';
import { HistoryTable } from '../../../components/publishing/history-table';
import { Button, Select, Spinner } from '@voxera/ui';
import { linksApi } from '../../../lib/api/links';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function PublishingHistoryPage() {
  const [providerFilter, setProviderFilter] = React.useState('all');

  const { data: publications = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = usePublications({
    status: 'published',
  });
  const { data: latestPosts } = useLatestPostInsights();
  const [clicksByCode, setClicksByCode] = React.useState<Record<string, number>>({});
  const insightsById = React.useMemo(() => {
    const map: Record<string, { reach?: number; likes?: number; comments?: number; error?: string }> = {};
    for (const item of latestPosts?.items || []) {
      map[item.publicationId] = {
        reach: item.insights?.reach || item.insights?.impressions || item.insights?.videoViews,
        likes: item.insights?.likes,
        comments: item.insights?.comments,
        error: item.error,
      };
    }
    return map;
  }, [latestPosts]);

  React.useEffect(() => {
    const codes = Array.from(
      new Set(
        publications
          .map((item) => (typeof item.publicationMetadata?.linkCode === 'string' ? item.publicationMetadata.linkCode : ''))
          .filter(Boolean)
      )
    );
    if (codes.length === 0) {
      setClicksByCode({});
      return;
    }
    let cancelled = false;
    linksApi
      .counts(codes)
      .then((rows) => {
        if (cancelled) return;
        const next: Record<string, number> = {};
        for (const row of rows) next[row.code] = row.clicks;
        setClicksByCode(next);
      })
      .catch(() => {
        if (!cancelled) setClicksByCode({});
      });
    return () => {
      cancelled = true;
    };
  }, [publications]);

  const filteredPublications = React.useMemo(() => {
    if (providerFilter === 'all') return publications;
    return publications.filter((p) => p.provider === providerFilter);
  }, [publications, providerFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.history" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Audit log of all completed, published, and recorded social distributions.
          </p>
        </div>

        <Button
          size="sm"
          variant="outline"
          type="button"
          disabled={isLoading}
          onClick={() => {
            const escape = (value: string) => `"${value.replace(/"/g, '""')}"`;
            const lines = [
              ['provider', 'caption', 'status', 'publishedAt', 'reach', 'likes', 'comments'].join(','),
              ...filteredPublications.map((item) => {
                const insight = insightsById[item._id] || {};
                return [
                  item.provider || '',
                  item.content?.text || '',
                  item.status || '',
                  item.publishedAt ? new Date(item.publishedAt).toISOString() : '',
                  insight.reach == null ? '' : String(insight.reach),
                  insight.likes == null ? '' : String(insight.likes),
                  insight.comments == null ? '' : String(insight.comments),
                ]
                  .map(escape)
                  .join(',');
              }),
            ];
            const blob = new Blob([lines.join('\n')], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'history.csv';
            link.click();
            URL.revokeObjectURL(url);
          }}
        >
          Download CSV
        </Button>
        <Select
          value={providerFilter}
          onChange={(e) => setProviderFilter(e.target.value)}
          options={[
            { value: 'all', label: 'All Providers' },
            { value: 'facebook', label: 'Facebook' },
            { value: 'instagram', label: 'Instagram' },
            { value: 'linkedin', label: 'LinkedIn' },
            { value: 'twitter', label: 'X (Twitter)' },
            { value: 'youtube', label: 'YouTube' },
            { value: 'tiktok', label: 'TikTok' },
            { value: 'pinterest', label: 'Pinterest' },
            { value: 'threads', label: 'Threads' },
            { value: 'bluesky', label: 'Bluesky' },
            { value: 'reddit', label: 'Reddit' },
            { value: 'google_business', label: 'Google Business' },
            { value: 'mastodon', label: 'Mastodon' },
            { value: 'telegram', label: 'Telegram' },
          ]}
          className="w-40"
        />
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="publishing history" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
        <HistoryTable publications={filteredPublications} insightsById={insightsById} clicksByCode={clicksByCode} />
      )}
    </div>
  );
}
