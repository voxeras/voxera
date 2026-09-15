'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSocialAccounts, useWorkspaceSocialConnections } from '../../../lib/query/hooks/use-social';
import { useCreateContent } from '../../../lib/query/hooks/use-content';
import { useCreatePublication, usePublishImmediately, useSchedulePublication } from '../../../lib/query/hooks/use-publications';
import { ComposerEditor } from '../../../components/composer/composer-editor';
import { ComposeAccountPicker } from '../../../components/composer/compose-account-picker';
import { PlatformPreviews } from '../../../components/composer/platform-previews';
import { ScheduleModal } from '../../../components/composer/schedule-modal';
import { Button, Spinner } from '@voxera/ui';
import type { MediaAssetRecord } from '../../../lib/api/media';
import { normalizeProvider, providerLabel } from '../../../components/composer/provider-meta';

export default function ComposePage() {
  const router = useRouter();
  const { data: orgAccounts = [], isLoading: loadingOrgAccounts } = useSocialAccounts();
  const { data: connections = [], isLoading: loadingConnections } = useWorkspaceSocialConnections();

  const createContentMutation = useCreateContent();
  const createPubMutation = useCreatePublication();
  const publishNowMutation = usePublishImmediately();
  const scheduleMutation = useSchedulePublication();

  const [title, setTitle] = React.useState('');
  const [text, setText] = React.useState('');
  const [linkUrl, setLinkUrl] = React.useState('');
  const [attachedMedia, setAttachedMedia] = React.useState<MediaAssetRecord[]>([]);
  const [selectedAccountIds, setSelectedAccountIds] = React.useState<string[]>([]);
  const [variants, setVariants] = React.useState<
    Record<string, { text?: string; mediaIds?: string[]; providerSpecific?: Record<string, unknown> }>
  >({});
  const [previewProvider, setPreviewProvider] = React.useState<string>('instagram');
  const [composeTab, setComposeTab] = React.useState<string>('all');
  const [isScheduleModalOpen, setIsScheduleModalOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const availableAccounts = React.useMemo(() => {
    const fromConnections = connections.map((c) => c.account);
    const combined = [...fromConnections];
    for (const orgAcc of orgAccounts) {
      if (!combined.some((a) => a._id === orgAcc._id)) {
        combined.push(orgAcc);
      }
    }
    return combined;
  }, [connections, orgAccounts]);

  const selectedAccounts = availableAccounts.filter((a) => selectedAccountIds.includes(a._id));
  const selectedProviders = Array.from(new Set(selectedAccounts.map((a) => normalizeProvider(a.provider))));

  React.useEffect(() => {
    if (selectedAccounts.length === 0) return;
    const stillValid = selectedAccounts.some(
      (a) =>
        a.provider === previewProvider ||
        (previewProvider === 'twitter' && a.provider === 'x') ||
        (previewProvider === 'x' && a.provider === 'twitter')
    );
    if (!stillValid) {
      const first = selectedAccounts[0];
      setPreviewProvider(first.provider === 'x' ? 'twitter' : first.provider);
    }
  }, [selectedAccounts, previewProvider]);

  const handleToggleAccount = (accountId: string) => {
    setSelectedAccountIds((prev) => {
      const next = prev.includes(accountId) ? prev.filter((id) => id !== accountId) : [...prev, accountId];
      if (next.length === 0) {
        setComposeTab('all');
        return next;
      }
      const first = availableAccounts.find((a) => a._id === next[0]);
      if (first) {
        setPreviewProvider(first.provider === 'x' ? 'twitter' : first.provider);
      }
      return next;
    });
  };

  const handleUpdateVariantText = (provider: string, variantText: string) => {
    setVariants((prev) => ({
      ...prev,
      [provider]: {
        ...prev[provider],
        text: variantText,
      },
    }));
  };

  const handleResetVariant = (provider: string) => {
    setVariants((prev) => {
      const next = { ...prev };
      delete next[provider];
      return next;
    });
  };

  const editorText =
    composeTab === 'all' ? text : (variants[composeTab]?.text ?? variants[composeTab === 'twitter' ? 'x' : composeTab]?.text ?? text);

  const handleEditorChange = (value: string) => {
    if (composeTab === 'all') {
      setText(value);
      return;
    }
    handleUpdateVariantText(composeTab, value);
  };

  const handleSaveAndDispatch = async (
    mode: 'draft' | 'publish_now' | 'schedule',
    scheduleData?: { date: string; time: string; timezone: string }
  ) => {
    if (!text.trim()) {
      alert('Write a message before posting.');
      return;
    }
    if (mode !== 'draft' && selectedAccountIds.length === 0) {
      alert('Select at least one social account.');
      return;
    }

    setIsSubmitting(true);

    try {
      const contentItem = await createContentMutation.mutateAsync({
        title: title || text.slice(0, 30),
        contentType: 'post',
        tags: title ? [title.toLowerCase().replace(/\s+/g, '-')] : [],
        notes: title || undefined,
        metadata: {
          text,
          mediaIds: attachedMedia.map((a) => a._id),
          linkUrl: linkUrl || null,
        },
      });

      if (selectedAccountIds.length > 0) {
        const pubPromises = selectedAccountIds.map(async (accId) => {
          const acc = availableAccounts.find((a) => a._id === accId);
          if (!acc) return;

          const provider = acc.provider;
          const overrideText = variants[provider]?.text ?? variants[normalizeProvider(provider)]?.text;

          const pub = await createPubMutation.mutateAsync({
            contentItemId: contentItem._id,
            data: {
              socialProviderAccountId: acc._id,
              content: {
                text: overrideText || text,
                linkUrl: linkUrl || undefined,
              },
              mediaAssetIds: attachedMedia.map((a) => a._id),
              providerOptions: variants[provider]?.providerSpecific || {},
            },
          });

          if (mode === 'publish_now') {
            await publishNowMutation.mutateAsync(pub._id);
          } else if (mode === 'schedule' && scheduleData) {
            let scheduledUtcIso = `${scheduleData.date}T${scheduleData.time}:00Z`;
            try {
              const [year, month, day] = scheduleData.date.split('-').map(Number);
              const [hours, minutes] = scheduleData.time.split(':').map(Number);
              const assumedUtc = new Date(Date.UTC(year, month - 1, day, hours, minutes, 0));
              const invdate = new Date(assumedUtc.toLocaleString('en-US', { timeZone: 'UTC' }));
              const targetDate = new Date(assumedUtc.toLocaleString('en-US', { timeZone: scheduleData.timezone }));
              const diff = invdate.getTime() - targetDate.getTime();
              scheduledUtcIso = new Date(assumedUtc.getTime() + diff).toISOString();
            } catch {
              // fallback
            }

            await scheduleMutation.mutateAsync({
              publicationId: pub._id,
              data: {
                scheduledAt: scheduledUtcIso,
                timezone: scheduleData.timezone,
              },
            });
          }
        });

        await Promise.all(pubPromises);
      }

      setIsSubmitting(false);
      if (mode === 'schedule') {
        router.push('/calendar');
      } else if (mode === 'publish_now') {
        router.push('/publishing');
      } else {
        router.push('/planner');
      }
    } catch (err: any) {
      setIsSubmitting(false);
      alert(err.message || 'Operation failed');
    }
  };

  const activeAccount =
    selectedAccounts.find(
      (a) =>
        a.provider === previewProvider ||
        (previewProvider === 'twitter' && a.provider === 'x') ||
        (previewProvider === 'x' && a.provider === 'twitter')
    ) || selectedAccounts[0];

  const previewMediaUrls = attachedMedia.map((a) => a.url || a.thumbnailUrl || '').filter(Boolean);
  const previewText =
    variants[previewProvider]?.text ??
    variants[previewProvider === 'twitter' ? 'x' : previewProvider]?.text ??
    text;

  const isLoading = (loadingOrgAccounts || loadingConnections) && availableAccounts.length === 0;

  if (isLoading) {
    return (
      <div className="flex h-full items-center justify-center bg-white dark:bg-slate-950">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (availableAccounts.length === 0) {
    return (
      <div className="flex h-full flex-col items-center justify-center bg-white p-6 dark:bg-slate-950">
        <div className="max-w-md space-y-4 text-center">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Select social networks
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Connect at least one account to compose, preview, and schedule posts.
          </p>
          <Button size="md" onClick={() => router.push('/social')}>
            Connect accounts
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-slate-950">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-5">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">Create post</h1>
          <p className="text-xs text-slate-500">Write once, tailor per network, then post or schedule.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" disabled={isSubmitting} onClick={() => handleSaveAndDispatch('draft')}>
            Save draft
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isSubmitting || selectedAccountIds.length === 0}
            onClick={() => setIsScheduleModalOpen(true)}
          >
            Schedule
          </Button>
          <Button
            size="sm"
            isLoading={isSubmitting}
            disabled={selectedAccountIds.length === 0}
            onClick={() => handleSaveAndDispatch('publish_now')}
          >
            Post now
          </Button>
        </div>
      </header>

      <div className="shrink-0 border-b border-slate-200 dark:border-slate-800">
        <ComposeAccountPicker
          accounts={availableAccounts}
          selectedAccountIds={selectedAccountIds}
          onToggleAccount={handleToggleAccount}
        />
      </div>

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[minmax(0,1fr)_400px]">
        <section className="flex min-h-0 flex-col overflow-y-auto border-r border-slate-200 p-4 dark:border-slate-800 sm:p-5">
          {selectedProviders.length > 0 ? (
            <div className="mb-4 flex gap-1 overflow-x-auto">
              <TabChip active={composeTab === 'all'} onClick={() => setComposeTab('all')}>
                All networks
              </TabChip>
              {selectedProviders.map((provider) => (
                <TabChip
                  key={provider}
                  active={composeTab === provider || (composeTab === 'twitter' && provider === 'x')}
                  customized={Boolean(variants[provider]?.text ?? variants[provider === 'x' ? 'twitter' : provider]?.text)}
                  onClick={() => {
                    setComposeTab(provider);
                    setPreviewProvider(provider === 'x' ? 'twitter' : provider);
                  }}
                >
                  {providerLabel(provider)}
                </TabChip>
              ))}
            </div>
          ) : (
            <div className="mb-4 rounded-xl border border-dashed border-slate-200 px-4 py-3 text-sm text-slate-500 dark:border-slate-800">
              Choose accounts above to customize copy per network.
            </div>
          )}

          <ComposerEditor
            title={title}
            onChangeTitle={setTitle}
            text={editorText}
            onChangeText={handleEditorChange}
            attachedMedia={attachedMedia}
            onAddMedia={(assets) => setAttachedMedia((prev) => [...prev, ...assets])}
            onRemoveMedia={(id) => setAttachedMedia((prev) => prev.filter((a) => a._id !== id))}
            linkUrl={linkUrl}
            onChangeLinkUrl={setLinkUrl}
            selectedProviders={composeTab === 'all' ? selectedProviders : [composeTab]}
            activeTab={composeTab}
            isCustomized={composeTab !== 'all' && Boolean(variants[composeTab]?.text)}
            onResetVariant={composeTab !== 'all' ? () => handleResetVariant(composeTab) : undefined}
          />
        </section>

        <aside className="hidden min-h-0 overflow-y-auto lg:block">
          {selectedAccounts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center bg-[#eef0f4] p-6 text-center dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200">Preview</p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Select a social account to see a live preview of this post.
              </p>
              <Link href="/social" className="mt-4 text-xs font-semibold text-indigo-600 hover:text-indigo-500">
                Manage accounts
              </Link>
            </div>
          ) : (
            <PlatformPreviews
              provider={previewProvider}
              onSelectProvider={setPreviewProvider}
              accountName={activeAccount?.displayName || activeAccount?.username || 'Voxera'}
              accountHandle={activeAccount?.username || 'voxera'}
              profilePictureUrl={activeAccount?.profilePictureUrl || null}
              text={previewText}
              mediaUrls={previewMediaUrls}
              linkPreview={linkUrl ? { title: 'Link', description: linkUrl } : undefined}
              availableProviders={selectedAccounts.map((a) => a.provider)}
            />
          )}
        </aside>
      </div>

      {isScheduleModalOpen && (
        <ScheduleModal
          isOpen={isScheduleModalOpen}
          onClose={() => setIsScheduleModalOpen(false)}
          isLoading={isSubmitting}
          onConfirm={(date, time, timezone) => {
            setIsScheduleModalOpen(false);
            handleSaveAndDispatch('schedule', { date, time, timezone });
          }}
        />
      )}
    </div>
  );
}

function TabChip({
  active,
  customized,
  onClick,
  children,
}: {
  active: boolean;
  customized?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition ${
        active
          ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300'
      }`}
    >
      {children}
      {customized ? <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" /> : null}
    </button>
  );
}
