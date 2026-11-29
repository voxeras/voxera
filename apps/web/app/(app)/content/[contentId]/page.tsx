'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useContentItem, useDeleteContent } from '../../../../lib/query/hooks/use-content';
import { usePublications, usePublicationInsights } from '../../../../lib/query/hooks/use-publications';
import { VersionHistoryDrawer } from '../../../../components/content/version-history-drawer';
import { ContentStatusBadge, ProviderBadge, PublicationStatusBadge, Button, Spinner } from '@voxera/ui';
import { contentApi } from '../../../../lib/api/content';
import { useTenantStore } from '../../../../lib/tenant/tenant-store';
import { useWorkspaceMembers } from '../../../../lib/query/hooks/use-workspaces';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { ApiClientError } from '@/lib/api/errors';
import { confirmAction } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function ContentDetailPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const contentId = params.contentId as string;

  const { data: item, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useContentItem(contentId);
  const { data: linkedPubs = EMPTY_LIST } = usePublications({ contentItemId: contentId });
  const deleteMutation = useDeleteContent();
  const [isVersionDrawerOpen, setIsVersionDrawerOpen] = React.useState(false);
  const workspaceId = useTenantStore((state) => state.activeWorkspace?._id || '');
  const { data: members = EMPTY_LIST } = useWorkspaceMembers(workspaceId);
  const [mentionId, setMentionId] = React.useState('');
  const [noteText, setNoteText] = React.useState('');
  const [noteError, setNoteError] = React.useState<string | null>(null);
  const [notes, setNotes] = React.useState<Array<{ userId: string; name: string; text: string; createdAt: string }>>([]);

  React.useEffect(() => {
    const stored = (item?.metadata as { teamNotes?: unknown } | undefined)?.teamNotes;
    setNotes(Array.isArray(stored) ? stored : []);
  }, [item]);

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  // A failed request is not the same as "doesn't exist": only a 404 should say Not Found.
  if (loadFailed && !(loadError instanceof ApiClientError && loadError.statusCode === 404)) {
    return <QueryErrorState error={loadError} what="this content item" onRetry={() => retryLoad()} />;
  }

  if (!item) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.contentContentId.contentItemNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/content')}>
          <T k="ui.contentContentId.returnToContentLibrary" />
        </Button>
      </div>
    );
  }

  const handleDelete = async () => {
    if ((await confirmAction('Are you sure you want to delete this content item and its linked publications?'))) {
      await deleteMutation.mutateAsync(contentId);
      router.push('/content');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push('/content')}>
            ← Back
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              <T k="ui.contentContentId.contentDetails" />
            </h1>
            <p className="text-xs text-slate-400"><T k="ui.contentContentId.id" />{' '}{item._id}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setIsVersionDrawerOpen(true)}>
            <T k="ui.contentContentId.versionHistory" />
          </Button>
          <Button variant="danger" size="sm" onClick={handleDelete}>
            <T k="common.delete" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Left Column: Post Copy & Metadata */}
        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3 dark:border-slate-800">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                <T k="ui.contentContentId.coreMessageContent" />
              </span>
              <ContentStatusBadge status={item.status} />
            </div>

            <p className="whitespace-pre-wrap text-sm leading-relaxed text-slate-800 dark:text-slate-200">
              {(item as any).content?.text || item.title}
            </p>

            {(item as any).content?.linkUrl && (
              <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
                <span className="font-semibold text-slate-900 dark:text-white"><T k="ui.contentContentId.link" />{' '}</span>
                <a href={(item as any).content.linkUrl} target="_blank" rel="noreferrer" className="text-primary-600 hover:underline">
                  {(item as any).content.linkUrl}
                </a>
              </div>
            )}
          </div>

          {/* Linked Publications */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">
              <T k="ui.contentContentId.linkedPlatformPublications" />{linkedPubs.length})
            </h3>

            {linkedPubs.length === 0 ? (
              <p className="text-xs text-slate-400">
                <T k="ui.contentContentId.noChannelPublicationsCreatedYet" />
              </p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800">
                {linkedPubs.map((pub: any) => (
                  <PublicationRow key={pub._id} pub={pub} />
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Workflow & Metadata Overview */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400"><T k="ui.contentContentId.notes" /></h3>
            {notes.length === 0 ? <p className="text-xs text-slate-500"><T k="ui.contentContentId.noNotesOnThisPost" /></p> : null}
            <ul className="space-y-2">
              {notes.map((note) => (
                <li key={`${note.createdAt}-${note.userId}`} className="text-xs text-slate-600 dark:text-slate-300">
                  <span className="font-semibold text-slate-800 dark:text-slate-100">{note.name}</span>
                  <span className="mt-0.5 block whitespace-pre-wrap">{note.text}</span>
                </li>
              ))}
            </ul>
            <form
              className="mt-3 space-y-2"
              onSubmit={(event) => {
                event.preventDefault();
                const text = noteText.trim();
                if (!text) return;
                setNoteError(null);
                contentApi
                  .addNote(contentId, text, mentionId || undefined)
                  .then((note) => {
                    setNotes((current) => [...current, note]);
                    setNoteText('');
                    setMentionId('');
                  })
                  .catch((err) => setNoteError(err instanceof Error ? err.message : 'The note was not saved.'));
              }}
            >
              <textarea
                value={noteText}
                onChange={(event) => setNoteText(event.target.value)}
                maxLength={1000}
                rows={3}
                placeholder={t('ui.contentContentId.leaveANoteForThe')}
                className="w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
              />
              <select
                value={mentionId}
                onChange={(event) => setMentionId(event.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
              >
                <option value=""><T k="ui.contentContentId.noMention" /></option>
                {(members as Array<{ userId: string; firstName?: string; lastName?: string; email?: string }>).map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {`${member.firstName || ''} ${member.lastName || ''}`.trim() || member.email || member.userId}
                  </option>
                ))}
              </select>
              <Button size="sm" type="submit" disabled={!noteText.trim()}>
                <T k="ui.contentContentId.addNote" />
              </Button>
              {noteError ? <p className="text-xs text-slate-500">{noteError}</p> : null}
            </form>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-400">
              <T k="ui.contentContentId.workflowStatus" />
            </h3>

            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-500"><T k="int.status" /></span>
                <ContentStatusBadge status={item.status} />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500"><T k="ui.contentContentId.postFormat" /></span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 capitalize">{item.contentType}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500"><T k="ui.contentContentId.createdAt" /></span>
                <span className="text-slate-700 dark:text-slate-300">{fmt.dateTime(item.createdAt)}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <VersionHistoryDrawer
        isOpen={isVersionDrawerOpen}
        onClose={() => setIsVersionDrawerOpen(false)}
        contentId={contentId}
      />
    </div>
  );
}

function PublicationRow({ pub }: { pub: any }) {
  const canFetchInsights =
    pub.status === 'published' &&
    Boolean(pub.providerPublicationId) &&
    ['facebook', 'instagram', 'youtube', 'meta'].includes(String(pub.provider));
  const { data: insights } = usePublicationInsights(pub._id, canFetchInsights);

  return (
    <div className="flex items-center justify-between gap-3 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <ProviderBadge provider={pub.provider} />
        <div className="min-w-0">
          <span className="text-xs font-semibold capitalize text-slate-800 dark:text-slate-200">
            {pub.provider}
          </span>
          {insights ? (
            <p className="truncate text-[11px] text-slate-400">
              {fmt.number(insights.impressions || 0)} impressions ·{' '}
              {fmt.number(insights.engagements || 0)} engagements
            </p>
          ) : null}
        </div>
      </div>
      <PublicationStatusBadge status={pub.status} />
    </div>
  );
}
