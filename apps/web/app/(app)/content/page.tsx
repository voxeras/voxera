'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useContentList, useDeleteContent } from '../../../lib/query/hooks/use-content';
import { ContentCard } from '../../../components/content/content-card';
import { Button, SearchInput, Select, Spinner, EmptyState } from '@voxera/ui';
import { campaignsApi, type CampaignRecord } from '../../../lib/api/campaigns';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { confirmAction } from '@/lib/feedback/notify';

export default function ContentLibraryPage() {
  const { t: i18nT } = useI18n();
  const [search, setSearch] = React.useState('');
  const [statusFilter, setStatusFilter] = React.useState('all');
  const [campaignId, setCampaignId] = React.useState('all');
  const [campaigns, setCampaigns] = React.useState<CampaignRecord[]>([]);
  const [campaignName, setCampaignName] = React.useState('');
  const [campaignStart, setCampaignStart] = React.useState('');
  const [campaignEnd, setCampaignEnd] = React.useState('');
  const [campaignNote, setCampaignNote] = React.useState<string | null>(null);

  React.useEffect(() => {
    campaignsApi.list().then(setCampaigns).catch(() => setCampaigns([]));
  }, []);

  const { data: contentList = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useContentList({
    status: statusFilter !== 'all' ? statusFilter : undefined,
    campaignId: campaignId !== 'all' ? campaignId : undefined,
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
    if ((await confirmAction('Delete this content item? This action will remove all linked draft publications.'))) {
      await deleteMutation.mutateAsync(id);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.content" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.content.repositoryOfAllDraftedApproved" />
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
          placeholder={i18nT('ui.content.filterContentItems')}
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
        <Select
          value={campaignId}
          onChange={(e: any) => setCampaignId(e.target.value)}
          options={[{ value: 'all', label: 'All campaigns' }, ...campaigns.map((campaign) => ({ value: campaign.id, label: campaign.name }))]}
          className="w-44"
        />
      </div>

      <form
        className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (event) => {
          event.preventDefault();
          setCampaignNote(null);
          try {
            const created = await campaignsApi.create({
              name: campaignName.trim(),
              startsAt: new Date(campaignStart).toISOString(),
              endsAt: new Date(campaignEnd).toISOString(),
            });
            setCampaigns((current) => [created, ...current]);
            setCampaignName('');
            setCampaignStart('');
            setCampaignEnd('');
            setCampaignNote('Campaign saved.');
          } catch (err: any) {
            setCampaignNote(err.message || 'The campaign could not be saved.');
          }
        }}
      >
        <label className="text-xs text-slate-500">
          <T k="ads.campaign" />
          <input
            value={campaignName}
            onChange={(event) => setCampaignName(event.target.value)}
            required
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          />
        </label>
        <label className="text-xs text-slate-500">
          <T k="video.start" />
          <input
            type="date"
            value={campaignStart}
            onChange={(event) => setCampaignStart(event.target.value)}
            required
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          />
        </label>
        <label className="text-xs text-slate-500">
          <T k="bot.type.end" />
          <input
            type="date"
            value={campaignEnd}
            onChange={(event) => setCampaignEnd(event.target.value)}
            required
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          />
        </label>
        <Button size="sm" type="submit">
          <T k="ui.content.saveCampaign" />
        </Button>
        {campaignNote ? <p className="text-xs text-slate-500">{campaignNote}</p> : null}
      </form>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your content library" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : filteredContent.length === 0 ? (
        <EmptyState
          title={i18nT('ui.content.noContentItems')}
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
