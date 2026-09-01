'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useWorkspaceSocialConnections } from '../../../lib/query/hooks/use-social';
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
  const { data: connections = [], isLoading: loadingAccounts } = useWorkspaceSocialConnections();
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
  const [isScheduleModalOpen, setIsScheduleModalOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const availableAccounts = React.useMemo(() => connections.map((c) => c.account), [connections]);

  const handleToggleAccount = (accountId: string) => {
    setSelectedAccountIds((prev) =>
      prev.includes(accountId) ? prev.filter((id) => id !== accountId) : [...prev, accountId]
    );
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
            await scheduleMutation.mutateAsync({
              publicationId: pub._id,
              data: {
                scheduledAt: `${scheduleData.date}T${scheduleData.time}:00Z`,
                timezone: scheduleData.timezone,
              },
            });
          }
        });

        await Promise.all(pubPromises);
      }

      setIsSubmitting(false);
      router.push('/app/content');
    } catch (err: any) {
      setIsSubmitting(false);
      alert(err.message || 'Operation failed');
    }
  };

  const activePreviewProvider = availableAccounts.find((a) => selectedAccountIds.includes(a._id))?.provider || 'twitter';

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

      {loadingAccounts ? (
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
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
                provider={activePreviewProvider}
                text={variants[activePreviewProvider]?.text ?? text}
                linkPreview={linkUrl ? { title: 'Link Attachment', description: linkUrl } : undefined}
              />
            </div>
          </div>
        </div>
      )}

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
