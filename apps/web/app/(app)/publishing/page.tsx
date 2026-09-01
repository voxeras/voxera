'use client';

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

export default function PublishingQueuePage() {
  const [activeTab, setActiveTab] = React.useState('all');

  const { data: publications = [], isLoading } = usePublications({
    status: activeTab !== 'all' ? activeTab : undefined,
  });

  const cancelMutation = useCancelPublication();
  const retryMutation = useRetryPublication();
  const publishNowMutation = usePublishImmediately();

  const handleCancel = async (id: string) => {
    if (confirm('Cancel this scheduled publication?')) {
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
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Publishing Queue
          </h1>
          <p className="text-xs text-slate-500">
            Real-time status of queued, scheduled, and processing channel dispatches.
          </p>
        </div>

        <Link href="/app/compose">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + Schedule New Post
          </Button>
        </Link>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} variant="pills" />
      </div>

      {isLoading ? (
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
