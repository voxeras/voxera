'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useContentList, useDeleteContent } from '../../../lib/query/hooks/use-content';
import { ContentCard } from '../../../components/content/content-card';
import { Button, SearchInput, Select, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { confirmAction } from '@/lib/feedback/notify';

export default function PlannerPage() {
  const { t: i18nT } = useI18n();
  const [search, setSearch] = React.useState('');
  const [selectedStatus, setSelectedStatus] = React.useState<string>('all');
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');

  const { data: contentList = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useContentList({
    status: selectedStatus !== 'all' ? selectedStatus : undefined,
  });

  const deleteMutation = useDeleteContent();

  const filteredContent = React.useMemo(() => {
    if (!search.trim()) return contentList;
    const q = search.toLowerCase();
    return contentList.filter((item) =>
      item.title?.toLowerCase().includes(q) ||
      (item as any).content?.text?.toLowerCase().includes(q) ||
      item.tags?.some((t) => t.toLowerCase().includes(q))
    );
  }, [contentList, search]);

  const handleDelete = async (id: string) => {
    if ((await confirmAction('Are you sure you want to delete this content item?'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  const statusOptions = [
    { value: 'all', label: 'All Statuses' },
    { value: 'draft', label: 'Drafts' },
    { value: 'in_review', label: 'In Review' },
    { value: 'approved', label: 'Approved' },
    { value: 'ready', label: 'Ready' },
    { value: 'archived', label: 'Archived' },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.planner" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.planner.organizeDraftAndTrackMulti" />
          </p>
        </div>

        <Link href="/compose">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + New Post
          </Button>
        </Link>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 items-center gap-3">
          <SearchInput
            placeholder={i18nT('ui.planner.searchContentByCopyOr')}
            value={search}
            onChange={(val) => setSearch(val)}
            onClear={() => setSearch('')}
            className="max-w-xs"
          />
          <Select
            value={selectedStatus}
            onChange={(e: any) => setSelectedStatus(e.target.value)}
            options={statusOptions}
            className="w-36"
          />
        </div>

        <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
              viewMode === 'grid'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <T k="ui.media.grid" />
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
              viewMode === 'list'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <T k="ui.media.list" />
          </button>
        </div>
      </div>

      {/* Content Stream */}
      {loadFailed ? (
        <QueryErrorState error={loadError} what="the planner" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : filteredContent.length === 0 ? (
        <EmptyState
          title={i18nT('ui.planner.noContentFound')}
          description="Create your first post or adjust your search filters."
          action={{
            label: 'Create Post',
            onClick: () => (window.location.href = '/compose'),
          }}
        />
      ) : (
        <div className={viewMode === 'grid' ? 'grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3' : 'space-y-3'}>
          {filteredContent.map((item) => (
            <ContentCard key={item._id} item={item} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
