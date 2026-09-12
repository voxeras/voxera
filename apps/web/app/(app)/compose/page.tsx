'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useSocialAccounts, useWorkspaceSocialConnections } from '../../../lib/query/hooks/use-social';
import { useCreateContent } from '../../../lib/query/hooks/use-content';
import { useCreatePublication, usePublishImmediately, useSchedulePublication } from '../../../lib/query/hooks/use-publications';
import { ComposerEditor } from '../../../components/composer/composer-editor';
import { PlatformVariants } from '../../../components/composer/platform-variants';
import { PlatformPreviews } from '../../../components/composer/platform-previews';
import { ScheduleModal } from '../../../components/composer/schedule-modal';
import { Button, Spinner } from '@voxera/ui';
import type { MediaAssetRecord } from '../../../lib/api/media';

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
  const [variants, setVariants] = React.useState<Record<string, { text?: string; mediaIds?: string[]; providerSpecific?: Record<string, unknown> }>>({});
  const [previewProvider, setPreviewProvider] = React.useState<string>('instagram');
  const [isScheduleModalOpen, setIsScheduleModalOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  // Combine workspace connections and organization accounts seamlessly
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

  // Auto-select connected accounts on initial load if none selected
  React.useEffect(() => {
    if (availableAccounts.length > 0 && selectedAccountIds.length === 0) {
      setSelectedAccountIds(availableAccounts.map((a) => a._id));
      const firstProv = availableAccounts[0]?.provider === 'x' ? 'twitter' : availableAccounts[0]?.provider || 'instagram';
      setPreviewProvider(firstProv);
    }
  }, [availableAccounts, selectedAccountIds.length]);

  const handleToggleAccount = (accountId: string) => {
    setSelectedAccountIds((prev) => {
      const next = prev.includes(accountId) ? prev.filter((id) => id !== accountId) : [...prev, accountId];
      if (next.length > 0 && !next.some((id) => {
        const acc = availableAccounts.find((a) => a._id === id);
        return acc && (acc.provider === previewProvider || (previewProvider === 'twitter' && acc.provider === 'x'));
      })) {
        const first = availableAccounts.find((a) => a._id === next[0]);
        if (first) {
          setPreviewProvider(first.provider === 'x' ? 'twitter' : first.provider);
        }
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

  // Main submission handler
  const handleSaveAndDispatch = async (mode: 'draft' | 'publish_now' | 'schedule', scheduleData?: { date: string; time: string; timezone: string }) => {
    if (!text.trim()) {
      alert('Please enter post text before proceeding.');
      return;
    }

    setIsSubmitting(true);

    try {
      // 1. Create Content Item
      const contentItem = await createContentMutation.mutateAsync({
        title: title || text.slice(0, 30),
        contentType: 'post',
        tags: title ? [title.toLowerCase().replace(/\s+/g, '-')] : [],
        notes: title ? [title] : [],
        metadata: {
          text,
          mediaIds: attachedMedia.map((a) => a._id),
          linkUrl: linkUrl || null,
        },
      });

      // 2. If accounts selected, create publications for each
      if (selectedAccountIds.length > 0) {
        const pubPromises = selectedAccountIds.map(async (accId) => {
          const acc = availableAccounts.find((a) => a._id === accId);
          if (!acc) return;

          const provider = acc.provider;
          const overrideText = variants[provider]?.text;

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

  const activeAccount = availableAccounts.find(
    (a) =>
      a.provider === previewProvider ||
      (previewProvider === 'twitter' && a.provider === 'x') ||
      (previewProvider === 'x' && a.provider === 'twitter')
  ) || availableAccounts[0];

  const previewMediaUrls = attachedMedia
    .map((a) => a.url || a.thumbnailUrl || '')
    .filter(Boolean);

  const isLoading = (loadingOrgAccounts || loadingConnections) && availableAccounts.length === 0;

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (availableAccounts.length === 0) {
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center p-4">
        <div className="mx-auto max-w-md space-y-6 rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-10">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 dark:bg-primary-950/50 dark:text-primary-400">
            <svg className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          </div>

          <div className="space-y-2">
            <h2 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
              Connect your account to use this
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              To compose, preview, and publish posts, you need to connect at least one social media channel to your workspace.
            </p>
          </div>

          <div className="pt-2">
            <Button
              variant="default"
              size="lg"
              className="w-full font-semibold shadow-md"
              onClick={() => router.push('/social')}
            >
              Connect Social Accounts
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Universal Content Composer
          </h1>
          <p className="text-xs text-slate-500">
            Create, adapt, preview, and dispatch multi-platform social media posts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            disabled={isSubmitting}
            onClick={() => handleSaveAndDispatch('draft')}
          >
            Save Draft
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isSubmitting || selectedAccountIds.length === 0}
            onClick={() => setIsScheduleModalOpen(true)}
          >
            Schedule Post
          </Button>
          <Button
            variant="default"
            size="sm"
            isLoading={isSubmitting}
            disabled={selectedAccountIds.length === 0}
            onClick={() => handleSaveAndDispatch('publish_now')}
          >
            Publish Now
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Left / Center Column: Editor & Platform Overrides */}
          <div className="space-y-6 lg:col-span-7">
            <PlatformVariants
              accounts={availableAccounts}
              selectedAccountIds={selectedAccountIds}
              onToggleAccount={handleToggleAccount}
              baseText={text}
              variants={variants}
              onUpdateVariantText={handleUpdateVariantText}
              onResetVariant={handleResetVariant}
            />

            <ComposerEditor
              title={title}
              onChangeTitle={setTitle}
              text={text}
              onChangeText={setText}
              attachedMedia={attachedMedia}
              onAddMedia={(assets) => setAttachedMedia((prev) => [...prev, ...assets])}
              onRemoveMedia={(id) => setAttachedMedia((prev) => prev.filter((a) => a._id !== id))}
              linkUrl={linkUrl}
              onChangeLinkUrl={setLinkUrl}
            />
          </div>

          {/* Right Column: Live Feed Previews */}
          <div className="space-y-4 lg:col-span-5">
            <div className="sticky top-20">
              <PlatformPreviews
                provider={previewProvider}
                onSelectProvider={setPreviewProvider}
                accountName={activeAccount?.displayName || activeAccount?.username || 'Voxera'}
                accountHandle={activeAccount?.username || 'voxera_hq'}
                profilePictureUrl={activeAccount?.profilePictureUrl || null}
                text={variants[previewProvider]?.text ?? variants[previewProvider === 'twitter' ? 'x' : previewProvider]?.text ?? text}
                mediaUrls={previewMediaUrls}
                linkPreview={linkUrl ? { title: 'Link Attachment', description: linkUrl } : undefined}
                availableProviders={availableAccounts.map((a) => a.provider)}
              />
            </div>
          </div>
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
