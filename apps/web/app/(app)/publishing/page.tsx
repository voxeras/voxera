'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import {
  usePublications,
  useCancelPublication,
  useRetryPublication,
  usePublishImmediately,
} from '../../../lib/query/hooks/use-publications';
import { QueueList } from '../../../components/publishing/queue-list';
import { Button, Spinner, Tabs } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { confirmAction } from '@/lib/feedback/notify';

export default function PublishingQueuePage() {
  const [activeTab, setActiveTab] = React.useState('all');

  const { data: publications = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = usePublications({
    status: activeTab !== 'all' ? activeTab : undefined,
  });

  const cancelMutation = useCancelPublication();
  const retryMutation = useRetryPublication();
  const publishNowMutation = usePublishImmediately();

  const handleCancel = async (id: string) => {
    if ((await confirmAction('Cancel this scheduled publication?'))) {
      await cancelMutation.mutateAsync({ publicationId: id, reason: 'Cancelled via web dashboard' });
    }
  };

  const handleRetry = async (id: string) => {
    await retryMutation.mutateAsync({ publicationId: id, reason: 'Manual retry via dashboard' });
  };

  const handlePublishNow = async (id: string) => {
    await publishNowMutation.mutateAsync(id);
  };

  const tabs = [
    { id: 'all', label: 'All Active' },
    { id: 'scheduled', label: 'Scheduled' },
    { id: 'queued', label: 'Queued' },
    { id: 'failed', label: 'Failed' },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.publishing" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Real-time status of queued, scheduled, and processing channel dispatches.
          </p>
        </div>

        <Link href="/compose">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + Schedule New Post
          </Button>
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} variant="pills" />
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="the publishing queue" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
        <QueueList
          publications={publications}
          onCancel={handleCancel}
          onRetry={handleRetry}
          onPublishNow={handlePublishNow}
        />
      )}
    </div>
  );
}
