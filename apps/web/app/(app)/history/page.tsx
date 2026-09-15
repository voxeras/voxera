'use client';

import * as React from 'react';
import { usePublications } from '../../../lib/query/hooks/use-publications';
import { HistoryTable } from '../../../components/publishing/history-table';
import { Select, Spinner } from '@voxera/ui';

export default function PublishingHistoryPage() {
  const [providerFilter, setProviderFilter] = React.useState('all');

  const { data: publications = [], isLoading } = usePublications({
    status: 'published',
  });

  const filteredPublications = React.useMemo(() => {
    if (providerFilter === 'all') return publications;
    return publications.filter((p) => p.provider === providerFilter);
  }, [publications, providerFilter]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Publishing History
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Audit log of all completed, published, and recorded social distributions.
          </p>
        </div>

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
          ]}
          className="w-40"
        />
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
        <HistoryTable publications={filteredPublications} />
      )}
    </div>
  );
}
