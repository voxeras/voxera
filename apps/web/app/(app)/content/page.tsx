'use client';

import * as React from 'react';
import Link from 'next/link';
import { useContentList, useDeleteContent } from '../../../lib/query/hooks/use-content';
import { ContentCard } from '../../../components/content/content-card';
import { Button, SearchInput, Select, Spinner, EmptyState } from '@voxera/ui';

export default function ContentLibraryPage() {
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');

  const { data: contentList = [], isLoading } = useContentList({
    status: statusFilter !== 'all' ? statusFilter : undefined,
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
    if (confirm('Delete this content item? This action will remove all linked draft publications.')) {
      await deleteMutation.mutateAsync(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Content Library
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Repository of all drafted, approved, and published post assets.
          </p>
        </div>

        <Link href="/compose">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + Create Post
          </Button>
        </Link>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <SearchInput
          placeholder="Filter content items..."
          value={search}
          onChange={(val) => setSearch(val)}
          onClear={() => setSearch('')}
          className="max-w-xs"
        />

        <Select
          value={statusFilter}
          onChange={(e: any) => setStatusFilter(e.target.value)}
          options={[
            { value: 'all', label: 'All Statuses' },
            { value: 'draft', label: 'Draft' },
            { value: 'in_review', label: 'In Review' },
            { value: 'approved', label: 'Approved' },
            { value: 'ready', label: 'Ready to Publish' },
          ]}
          className="w-40"
        />
      </div>

      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : filteredContent.length === 0 ? (
        <EmptyState
          title="No content items"
          description="Create your first social media post in the Universal Composer."
          action={{
            label: 'Open Composer',
            onClick: () => (window.location.href = '/'),
          }}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filteredContent.map((item) => (
            <ContentCard key={item._id} item={item} onDelete={handleDelete} />
          ))}
        </div>
      )}
    </div>
  );
}
