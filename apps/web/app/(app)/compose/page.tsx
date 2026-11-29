'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { useSocialAccounts, useWorkspaceSocialConnections } from '../../../lib/query/hooks/use-social';
import { useCreateContent } from '../../../lib/query/hooks/use-content';
import { useCreatePublication, usePublishImmediately, useSchedulePublication } from '../../../lib/query/hooks/use-publications';
import { ComposerEditor } from '../../../components/composer/composer-editor';
import { ComposeAccountPicker } from '../../../components/composer/compose-account-picker';
import { PlatformPreviews } from '../../../components/composer/platform-previews';
import { ScheduleModal } from '../../../components/composer/schedule-modal';
import { Button, Spinner } from '@voxera/ui';
import { mediaApi, type MediaAssetRecord } from '../../../lib/api/media';
import { normalizeProvider, providerLabel } from '../../../components/composer/provider-meta';
import { YoutubePublishOptions, type YoutubePublishOptionsValue } from '../../../components/composer/youtube-publish-options';
import { ImageEditor } from '../../../components/media/image-editor';
import { VideoEditor, type VideoCover } from '../../../components/media/video-editor';
import { AiImageGenerator } from '../../../components/media/ai-image-generator';
import { useBrandKit } from '../../../lib/query/hooks/use-organizations';
import { NetworkPublishOptions, type NetworkPublishOptionsValue } from '../../../components/composer/network-publish-options';
import {
  EMPTY_TIKTOK_OPTIONS,
  TikTokPublishOptions,
  tiktokOptionsProblem,
  tiktokProviderOptions,
  type TikTokPublishOptionsValue,
} from '../../../components/composer/tiktok-publish-options';
import { planUpgradeMessage } from '../../../lib/billing/plan-error';
import { AiAssistantDrawer } from '../../../features/ai/components/ai-assistant-drawer';
import { apiClient } from '../../../lib/api/client';
import { campaignsApi, type CampaignRecord } from '../../../lib/api/campaigns';
import { contentApi } from '../../../lib/api/content';
import { linksApi } from '../../../lib/api/links';
import { workspacesApi } from '../../../lib/api/workspaces';
import { integrationsApi } from '../../../lib/api/integrations';
import { useHasFeature } from '@/lib/query/hooks/use-entitlements';
import { useContentList } from '../../../lib/query/hooks/use-content';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { EMPTY_LIST } from '@/lib/query/empty';
import { notify } from '@/lib/feedback/notify';
import { useI18n } from '../../../lib/i18n/provider';

function campaignSlug(name?: string) {
  const slug = (name || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'post';
}

function withUtm(url: string, campaignName?: string) {
  try {
    const parsed = new URL(url);
    if (!parsed.searchParams.has('utm_source')) parsed.searchParams.set('utm_source', 'voxera');
    if (!parsed.searchParams.has('utm_medium')) parsed.searchParams.set('utm_medium', 'social');
    const current = parsed.searchParams.get('utm_campaign');
    const next = campaignSlug(campaignName);
    if (!current || current === 'post') parsed.searchParams.set('utm_campaign', next);
    return parsed.toString();
  } catch {
    return url;
  }
}

function captionWithTrackedLink(caption: string, link: string, campaignName?: string) {
  const trimmed = link.trim();
  if (!trimmed) return caption;
  const tagged = withUtm(trimmed, campaignName);
  if (caption.includes(trimmed)) return caption.replace(trimmed, tagged);
  const match = caption.match(/https?:\/\/[^\s]+/);
  if (match) return caption.replace(match[0], withUtm(match[0], campaignName));
  return caption;
}

function captionWithShortLink(caption: string, link: string, shortUrl: string) {
  const trimmed = link.trim();
  if (!trimmed) return caption;
  if (caption.includes(trimmed)) return caption.replace(trimmed, shortUrl);
  const match = caption.match(/https?:\/\/[^\s]+/);
  if (match) return caption.replace(match[0], shortUrl);
  return caption;
}

export default function ComposePage() {
  const { t } = useI18n();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { data: orgAccounts = EMPTY_LIST, isLoading: loadingOrgAccounts } = useSocialAccounts();
  const { data: connections = EMPTY_LIST, isLoading: loadingConnections } = useWorkspaceSocialConnections();

  const createContentMutation = useCreateContent();
  const createPubMutation = useCreatePublication();
  const publishNowMutation = usePublishImmediately();
  const scheduleMutation = useSchedulePublication();

  const [title, setTitle] = React.useState('');
  const [text, setText] = React.useState('');
  const [linkUrl, setLinkUrl] = React.useState('');
  const [linkCard, setLinkCard] = React.useState<{ title: string; description: string; image?: string | null } | null>(null);
  const [firstComment, setFirstComment] = React.useState('');
  const [shopifyProducts, setShopifyProducts] = React.useState<Array<{ id: string; title: string }>>([]);
  const [shopifyNote, setShopifyNote] = React.useState<string | null>(null);
  const [shopifyProductId, setShopifyProductId] = React.useState('');
  const [postAsStory, setPostAsStory] = React.useState(false);
  const [aiOpen, setAiOpen] = React.useState(false);
  const [aiBusy, setAiBusy] = React.useState<'hashtags' | 'rewrite' | null>(null);
  const [aiNote, setAiNote] = React.useState<string | null>(null);
  const [campaignId, setCampaignId] = React.useState('');
  const [campaigns, setCampaigns] = React.useState<CampaignRecord[]>([]);
  const [groupName, setGroupName] = React.useState('');
  const [hashtagGroups, setHashtagGroups] = React.useState<Array<{ name: string; tags: string[] }>>([]);
  const workspaceId = useTenantStore((state) => state.activeWorkspace?._id || '');
  const { data: templates = EMPTY_LIST } = useContentList({ contentType: 'template', limit: 50 });
  const [attachedMedia, setAttachedMedia] = React.useState<MediaAssetRecord[]>([]);
  const [videoCover, setVideoCover] = React.useState<VideoCover | null>(null);
  const [editingMedia, setEditingMedia] = React.useState<MediaAssetRecord | null>(null);
  const [generatingImage, setGeneratingImage] = React.useState(false);
  const brandKit = useBrandKit();
  const [selectedAccountIds, setSelectedAccountIds] = React.useState<string[]>([]);
  const [variants, setVariants] = React.useState<
    Record<string, { text?: string; mediaIds?: string[]; providerSpecific?: Record<string, unknown> }>
  >({});
  const [previewProvider, setPreviewProvider] = React.useState<string>('instagram');
  const [composeTab, setComposeTab] = React.useState<string>('all');
  const [isScheduleModalOpen, setIsScheduleModalOpen] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [youtubeOptions, setYoutubeOptions] = React.useState<YoutubePublishOptionsValue>({
    privacyStatus: 'private',
    categoryId: '',
    madeForKids: false,
    playlistId: '',
    publishAt: '',
    defaultLanguage: '',
  });
  const [tiktokOptions, setTiktokOptions] = React.useState<TikTokPublishOptionsValue>(EMPTY_TIKTOK_OPTIONS);
  const [networkOptions, setNetworkOptions] = React.useState<NetworkPublishOptionsValue>({
    subreddit: '',
    title: '',
    topicType: 'STANDARD',
    eventStart: '',
    eventTitle: '',
    offerTitle: '',
    actionType: 'LEARN_MORE',
    visibility: 'public',
    spoiler: '',
    pollQuestion: '',
    pollOptions: '',
    telegramPollOptions: '',
  });

  React.useEffect(() => {
    campaignsApi.list().then(setCampaigns).catch(() => setCampaigns([]));
  }, []);

  const { allowed: hasIntegrations } = useHasFeature('integrations');
  React.useEffect(() => {
    // Shopify product tagging is an Integrations feature; don't call it on plans without it.
    if (!hasIntegrations) return;
    integrationsApi
      .shopifyProducts()
      .then((result) => {
        setShopifyProducts(result.products || []);
        setShopifyNote(result.note || null);
      })
      .catch(() => {
        setShopifyProducts([]);
        setShopifyNote('Shopify products stay empty until the catalog is connected.');
      });
  }, [hasIntegrations]);

  React.useEffect(() => {
    if (!workspaceId) return;
    workspacesApi
      .getById(workspaceId)
      .then((workspace) => setHashtagGroups(workspace.settings?.hashtagGroups || []))
      .catch(() => setHashtagGroups([]));
  }, [workspaceId]);

  React.useEffect(() => {
    const url = linkUrl.trim();
    let parsed: URL | null = null;
    try {
      parsed = new URL(url);
    } catch {
      parsed = null;
    }
    if (!parsed || !/^https?:$/.test(parsed.protocol)) {
      setLinkCard(null);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      apiClient
        .get<{ title?: string | null; description?: string | null; imageUrl?: string | null }>(
          '/api/v1/link-previews',
          { params: { url } }
        )
        .then((preview) => {
          if (cancelled) return;
          if (!preview.title) {
            setLinkCard({ title: 'Link', description: url });
            return;
          }
          setLinkCard({
            title: preview.title,
            description: preview.description || url,
            image: preview.imageUrl || null,
          });
        })
        .catch(() => {
          if (!cancelled) setLinkCard({ title: 'Link', description: url });
        });
    }, 400);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [linkUrl]);

  const availableAccounts = React.useMemo(() => {
    const fromConnections = connections.map((c) => c.account);
    const combined = [...fromConnections];
    for (const orgAcc of orgAccounts) {
      if (!combined.some((a) => a._id === orgAcc._id)) {
        combined.push(orgAcc);
      }
    }
    return combined.filter((account) => account.provider !== 'whatsapp');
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

  const runCaptionAi = async (kind: 'hashtags' | 'rewrite') => {
    const caption = editorText.trim();
    if (!caption || aiBusy) return;
    setAiNote(null);
    setAiBusy(kind);
    try {
      if (kind === 'hashtags') {
        const data = await apiClient.post<{ hashtags?: string[] }>('/api/v1/ai/hashtags', { text: caption });
        const tags = (data.hashtags || []).filter(
          (tag) => tag && !caption.toLowerCase().includes(tag.toLowerCase())
        );
        if (tags.length) handleEditorChange(`${caption}\n\n${tags.join(' ')}`);
      } else {
        const data = await apiClient.post<{ content?: string }>('/api/v1/ai/rewrite', {
          text: caption,
          tone: 'clear',
        });
        if (data.content?.trim()) handleEditorChange(data.content.trim());
      }
    } catch (err) {
      setAiNote(planUpgradeMessage(err, 'The caption was left unchanged.'));
    } finally {
      setAiBusy(null);
    }
  };

  const handleSaveAndDispatch = async (
    mode: 'draft' | 'publish_now' | 'schedule',
    scheduleData?: { date: string; time: string; timezone: string }
  ) => {
    if (!text.trim()) {
      notify.error('Write a message before posting.');
      return;
    }
    if (mode !== 'draft' && selectedAccountIds.length === 0) {
      notify.error('Select at least one social account.');
      return;
    }
    const tiktokProblem = selectedProviders.includes('tiktok') && mode !== 'draft' ? tiktokOptionsProblem(tiktokOptions) : null;
    if (tiktokProblem) {
      notify.error(tiktokProblem);
      return;
    }

    setIsSubmitting(true);

    try {
      const contentItem = await createContentMutation.mutateAsync({
        title: title || text.slice(0, 30),
        contentType: 'post',
        campaignId: campaignId || null,
        tags: title ? [title.toLowerCase().replace(/\s+/g, '-')] : [],
        notes: title || undefined,
        metadata: {
          text,
          mediaIds: attachedMedia.map((a) => a._id),
          linkUrl: linkUrl || null,
        },
      });

      if (selectedAccountIds.length > 0) {
        const campaignName = campaigns.find((campaign) => campaign.id === campaignId)?.name;
        let trackedLink = linkUrl.trim();
        let linkCode: string | undefined;
        if (trackedLink) {
          const destination = withUtm(trackedLink, campaignName);
          try {
            const short = await linksApi.create(destination);
            trackedLink = short.url;
            linkCode = short.code;
          } catch {
            trackedLink = destination;
          }
        }
        const pubPromises = selectedAccountIds.map(async (accId) => {
          const acc = availableAccounts.find((a) => a._id === accId);
          if (!acc) return;

          const provider = acc.provider;
          const overrideText = variants[provider]?.text ?? variants[normalizeProvider(provider)]?.text;
          const caption = linkCode
            ? captionWithShortLink(overrideText || text, linkUrl, trackedLink)
            : captionWithTrackedLink(overrideText || text, linkUrl, campaignName);
          const story = postAsStory && (provider === 'instagram' || provider === 'facebook');
          // The cover only applies while the video it was picked for is still attached.
          const cover = videoCover && attachedMedia.some((a) => a._id === videoCover.videoAssetId) ? videoCover : null;
          const coverOptions =
            cover && (provider === 'instagram' || provider === 'tiktok')
              ? { coverTimeMs: cover.timeMs }
              : cover?.imageUrl && provider === 'youtube'
                ? { coverImageUrl: cover.imageUrl }
                : {};
          const providerOptions =
            provider === 'youtube'
              ? {
                  ...(variants.youtube?.providerSpecific || {}),
                  ...coverOptions,
                  title: title || undefined,
                  privacyStatus: youtubeOptions.privacyStatus,
                  categoryId: youtubeOptions.categoryId || undefined,
                  madeForKids: youtubeOptions.madeForKids,
                  playlistId: youtubeOptions.playlistId || undefined,
                  defaultLanguage: youtubeOptions.defaultLanguage || undefined,
                  publishAt: youtubeOptions.publishAt ? new Date(youtubeOptions.publishAt).toISOString() : undefined,
                }
              : {
                  ...(variants[provider]?.providerSpecific || {}),
                  ...(provider === 'instagram' && firstComment.trim() ? { firstComment: firstComment.trim() } : {}),
                  ...(provider === 'instagram' && shopifyProductId
                    ? { productTags: [{ product_id: shopifyProductId }] }
                    : {}),
                  ...(provider === 'tiktok' ? tiktokProviderOptions(tiktokOptions) : {}),
                  ...coverOptions,
                  ...(provider === 'reddit'
                    ? { subreddit: networkOptions.subreddit, title: networkOptions.title || title }
                    : {}),
                  ...(provider === 'google_business'
                    ? {
                        topicType: networkOptions.topicType,
                        eventStart: networkOptions.eventStart,
                        eventTitle: networkOptions.eventTitle,
                        offerTitle: networkOptions.offerTitle,
                        actionType: networkOptions.actionType,
                      }
                    : {}),
                  ...(provider === 'mastodon'
                    ? {
                        visibility: networkOptions.visibility,
                        spoiler: networkOptions.spoiler,
                        pollOptions: networkOptions.pollOptions.split(',').map((item) => item.trim()).filter(Boolean),
                      }
                    : {}),
                  ...(provider === 'telegram'
                    ? {
                        pollQuestion: networkOptions.pollQuestion,
                        pollOptions: networkOptions.telegramPollOptions.split(',').map((item) => item.trim()).filter(Boolean),
                      }
                    : {}),
                };

          const pub = await createPubMutation.mutateAsync({
            contentItemId: contentItem._id,
            data: {
              socialProviderAccountId: acc._id,
              targetType: story ? 'story' : 'post',
              content: {
                text: caption,
                linkUrl: trackedLink || undefined,
              },
              publicationMetadata: linkCode ? { linkCode } : undefined,
              mediaAssetIds: attachedMedia.map((a) => a._id),
              providerOptions,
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
      notify.error(planUpgradeMessage(err, 'Operation failed'));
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
            <T k="compose.selectNetworks" />
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            <T k="compose.connectFirst" />
          </p>
          <Button size="md" onClick={() => router.push('/social')}>
            <T k="compose.connectAccounts" />
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-full min-h-0 flex-col bg-white dark:bg-slate-950">
      <header className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-slate-800 sm:px-5">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="pages.compose" /></h1>
          <p className="text-xs text-slate-500"><T k="compose.subtitle" /></p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" isLoading={aiBusy === 'hashtags'} disabled={!editorText.trim() || Boolean(aiBusy)} onClick={() => runCaptionAi('hashtags')}>
            <T k="compose.hashtags" />
          </Button>
          <Button variant="ghost" size="sm" isLoading={aiBusy === 'rewrite'} disabled={!editorText.trim() || Boolean(aiBusy)} onClick={() => runCaptionAi('rewrite')}>
            <T k="compose.rewrite" />
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setAiOpen(true)}>
            <T k="compose.askAi" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={isSubmitting || !text.trim()}
            onClick={() => {
              setAiNote(null);
              contentApi
                .create({
                  title: (title || text).slice(0, 30) || 'Template',
                  contentType: 'template',
                  metadata: { text },
                })
                .then(async () => {
                  setAiNote('Saved as a template.');
                  await queryClient.invalidateQueries({ queryKey: ['organizations'] });
                })
                .catch((err) => setAiNote(planUpgradeMessage(err, 'The template was not saved.')));
            }}
          >
            <T k="compose.saveTemplate" />
          </Button>
          <Button variant="ghost" size="sm" disabled={isSubmitting} onClick={() => handleSaveAndDispatch('draft')}>
            <T k="compose.saveDraft" />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={isSubmitting || selectedAccountIds.length === 0}
            onClick={() => setIsScheduleModalOpen(true)}
          >
            <T k="compose.schedule" />
          </Button>
          <Button
            size="sm"
            isLoading={isSubmitting}
            disabled={selectedAccountIds.length === 0}
            onClick={() => handleSaveAndDispatch('publish_now')}
          >
            <T k="compose.postNow" />
          </Button>
        </div>
      </header>
      {aiNote ? <p className="px-4 py-2 text-xs text-rose-600 sm:px-5">{aiNote}</p> : null}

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
                <T k="common.allNetworks" />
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
              <T k="compose.chooseAccountsFirst" />
            </div>
          )}

          {templates.length > 0 ? (
            <label className="mb-3 block text-xs text-slate-500">
              <T k="compose.template" />
              <select
                defaultValue=""
                onChange={(event) => {
                  const item = templates.find((template) => template._id === event.target.value);
                  const caption =
                    item && typeof (item.metadata as { text?: unknown } | undefined)?.text === 'string'
                      ? String((item.metadata as { text?: string }).text)
                      : item?.title || '';
                  if (caption) setText(caption);
                }}
                className="mt-1 block w-full max-w-xs rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
              >
                <option value=""><T k="compose.loadTemplate" /></option>
                {templates.map((template) => (
                  <option key={template._id} value={template._id}>
                    <T k={template.title} />
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          <div className="mb-3 flex flex-wrap items-end gap-2">
            <label className="text-xs text-slate-500">
              <T k="compose.hashtagGroup" />
              <input
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
                placeholder={t('compose.namePlaceholder')}
                className="mt-1 block w-40 rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
              />
            </label>
            <Button
              variant="outline"
              size="sm"
              type="button"
              disabled={!workspaceId}
              onClick={() => {
                const tags = Array.from(
                  new Set((editorText.match(/#[\p{L}\p{N}_]+/gu) || []).map((tag) => tag.slice(0, 50)))
                ).slice(0, 30);
                if (!groupName.trim() || tags.length === 0) {
                  setAiNote('Type a name and include hashtags in the caption.');
                  return;
                }
                if (hashtagGroups.length >= 20) {
                  setAiNote('This workspace already has 20 hashtag groups.');
                  return;
                }
                const next = [...hashtagGroups, { name: groupName.trim().slice(0, 40), tags }];
                workspacesApi
                  .update(workspaceId, { settings: { hashtagGroups: next } })
                  .then(() => {
                    setHashtagGroups(next);
                    setGroupName('');
                    setAiNote('Hashtag group saved.');
                  })
                  .catch((err) => setAiNote(planUpgradeMessage(err, 'The hashtag group was not saved.')));
              }}
            >
              <T k="compose.saveGroup" />
            </Button>
            {hashtagGroups.length > 0 ? (
              <select
                defaultValue=""
                onChange={(event) => {
                  const group = hashtagGroups.find((item) => item.name === event.target.value);
                  if (!group) return;
                  const missing = group.tags.filter((tag) => !editorText.toLowerCase().includes(tag.toLowerCase()));
                  if (missing.length) handleEditorChange(`${editorText.trim()}\n\n${missing.join(' ')}`.trim());
                  event.target.value = '';
                }}
                className="rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
              >
                <option value=""><T k="compose.insertGroup" /></option>
                {hashtagGroups.map((group) => (
                  <option key={group.name} value={group.name}>
                    {group.name}
                  </option>
                ))}
              </select>
            ) : null}
          </div>

          {campaigns.length > 0 ? (
            <label className="mb-3 block text-xs text-slate-500">
              <T k="compose.campaign" />
              <select
                value={campaignId}
                onChange={(event) => setCampaignId(event.target.value)}
                className="mt-1 block w-full max-w-xs rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
              >
                <option value=""><T k="compose.noCampaign" /></option>
                {campaigns.map((campaign) => (
                  <option key={campaign.id} value={campaign.id}>
                    {campaign.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {attachedMedia.some((asset) => asset.mediaType === 'image') ? (
            <div className="mb-3 space-y-2">
              <p className="text-xs text-slate-500">
                <T k="compose.altTextHint" />
              </p>
              {attachedMedia
                .filter((asset) => asset.mediaType === 'image')
                .map((asset) => (
                  <label key={asset._id} className="block text-xs text-slate-500">
                    {asset.originalFilename}
                    <input
                      value={asset.metadata?.altText || ''}
                      maxLength={300}
                      placeholder={t('compose.altPlaceholder')}
                      onChange={(event) => {
                        const altText = event.target.value;
                        setAttachedMedia((current) =>
                          current.map((item) =>
                            item._id === asset._id ? { ...item, metadata: { ...item.metadata, altText } } : item
                          )
                        );
                      }}
                      onBlur={(event) => {
                        mediaApi.updateAltText(asset._id, event.target.value.trim()).catch(() => undefined);
                      }}
                      className="mt-1 block w-full rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
                    />
                  </label>
                ))}
            </div>
          ) : null}

          <ComposerEditor
            title={title}
            onChangeTitle={setTitle}
            text={editorText}
            onChangeText={handleEditorChange}
            attachedMedia={attachedMedia}
            onAddMedia={(assets) => setAttachedMedia((prev) => [...prev, ...assets])}
            onRemoveMedia={(id) => setAttachedMedia((prev) => prev.filter((a) => a._id !== id))}
            onEditMedia={(id) => setEditingMedia(attachedMedia.find((a) => a._id === id) || null)}
            linkUrl={linkUrl}
            onChangeLinkUrl={setLinkUrl}
            selectedProviders={composeTab === 'all' ? selectedProviders : [composeTab]}
            activeTab={composeTab}
            isCustomized={composeTab !== 'all' && Boolean(variants[composeTab]?.text)}
            onResetVariant={composeTab !== 'all' ? () => handleResetVariant(composeTab) : undefined}
          />
          <div className="mt-4 space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
            <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-200">
              <input type="checkbox" checked={postAsStory} onChange={(event) => setPostAsStory(event.target.checked)} />
              <T k="compose.asStory" />
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              <T k="compose.firstComment" />
              <textarea
                value={firstComment}
                onChange={(event) => setFirstComment(event.target.value)}
                rows={2}
                placeholder={t('compose.firstCommentPlaceholder')}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm font-normal normal-case tracking-normal text-slate-900 dark:border-slate-700 dark:text-white"
              />
            </label>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-500">
              <T k="compose.shoppingTag" />
              <select
                value={shopifyProductId}
                onChange={(event) => setShopifyProductId(event.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-transparent px-3 py-2 text-sm font-normal normal-case tracking-normal dark:border-slate-700"
              >
                <option value=""><T k="common.none" /></option>
                {shopifyProducts.map((product) => (
                  <option key={product.id} value={product.id}>
                    <T k={product.title} />
                  </option>
                ))}
              </select>
            </label>
            {shopifyNote ? <p className="text-xs text-slate-400">{shopifyNote}</p> : null}
          </div>
          <div className="mb-2 flex justify-end">
            <Button variant="ghost" size="sm" onClick={() => setGeneratingImage(true)}>
              ✨ Generate image
            </Button>
          </div>
          {generatingImage ? (
            <AiImageGenerator
              onClose={() => setGeneratingImage(false)}
              onPick={(asset) => {
                setAttachedMedia((prev) => [...prev, asset]);
                setGeneratingImage(false);
              }}
            />
          ) : null}
          {editingMedia?.mediaType === 'video' ? (
            <VideoEditor
              asset={editingMedia}
              onClose={() => setEditingMedia(null)}
              onSaved={({ asset, cover }) => {
                setAttachedMedia((prev) => prev.map((a) => (a._id === editingMedia._id ? asset : a)));
                setVideoCover(cover);
                setEditingMedia(null);
              }}
            />
          ) : editingMedia ? (
            <ImageEditor
              asset={editingMedia}
              brandKit={brandKit}
              onClose={() => setEditingMedia(null)}
              onSaved={(saved) => {
                // Swap the edited copy in where the original was attached.
                setAttachedMedia((prev) => prev.map((a) => (a._id === editingMedia._id ? saved : a)));
                setEditingMedia(null);
              }}
            />
          ) : null}
          <NetworkPublishOptions providers={selectedProviders} value={networkOptions} onChange={setNetworkOptions} />
          {selectedProviders.includes('tiktok') ? (
            <TikTokPublishOptions
              accountId={selectedAccounts.find((account) => account.provider === 'tiktok')?._id || ''}
              value={tiktokOptions}
              onChange={setTiktokOptions}
            />
          ) : null}
          {selectedProviders.includes('youtube') ? (
            <YoutubePublishOptions
              accountId={selectedAccounts.find((account) => account.provider === 'youtube')?._id || ''}
              value={youtubeOptions}
              onChange={setYoutubeOptions}
            />
          ) : null}
        </section>

        <aside className="hidden min-h-0 overflow-y-auto lg:block">
          {selectedAccounts.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center bg-[#eef0f4] p-6 text-center dark:bg-slate-900">
              <p className="text-sm font-medium text-slate-700 dark:text-slate-200"><T k="compose.preview" /></p>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                <T k="compose.previewEmpty" />
              </p>
              <Link href="/social" className="mt-4 text-xs font-semibold text-indigo-600 hover:text-indigo-500">
                <T k="compose.manageAccounts" />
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
              linkPreview={linkUrl ? linkCard || { title: 'Link', description: linkUrl } : undefined}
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
          accountId={selectedAccountIds[0]}
          onConfirm={(date, time, timezone) => {
            setIsScheduleModalOpen(false);
            handleSaveAndDispatch('schedule', { date, time, timezone });
          }}
        />
      )}
      <AiAssistantDrawer
        isOpen={aiOpen}
        onClose={() => setAiOpen(false)}
        onInsert={(draft) => {
          setText(draft);
          setComposeTab('all');
        }}
      />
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
