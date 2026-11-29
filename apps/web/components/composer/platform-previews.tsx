'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { ProviderBadge } from '@voxera/ui';
import { FacebookPreview } from './previews/facebook-preview';
import { InstagramPreview } from './previews/instagram-preview';
import { YouTubePreview } from './previews/youtube-preview';
import { LinkedInPreview } from './previews/linkedin-preview';
import { XPreview } from './previews/x-preview';
import { TikTokPreview } from './previews/tiktok-preview';
import { ThreadsPreview } from './previews/threads-preview';
import { PinterestPreview } from './previews/pinterest-preview';
import { NetworkPreview } from './previews/network-preview';

export interface PlatformPreviewsProps {
  provider: string;
  accountName?: string;
  accountHandle?: string;
  profilePictureUrl?: string | null;
  text: string;
  mediaUrls?: string[];
  linkPreview?: { title: string; description: string; image?: string | null };
  onSelectProvider?: (provider: string) => void;
  availableProviders?: string[];
}

const SUPPORTED_PREVIEW_PROVIDERS = [
  { id: 'facebook', label: 'Facebook', iconColor: '#1877F2' },
  { id: 'instagram', label: 'Instagram', iconColor: '#E1306C' },
  { id: 'youtube', label: 'YouTube', iconColor: '#FF0000' },
  { id: 'linkedin', label: 'LinkedIn', iconColor: '#0A66C2' },
  { id: 'twitter', label: 'X (Twitter)', iconColor: '#000000' },
  { id: 'tiktok', label: 'TikTok', iconColor: '#000000' },
  { id: 'threads', label: 'Threads', iconColor: '#000000' },
  { id: 'pinterest', label: 'Pinterest', iconColor: '#E60023' },
  { id: 'bluesky', label: 'Bluesky', iconColor: '#1185FE' },
  { id: 'reddit', label: 'Reddit', iconColor: '#FF4500' },
  { id: 'google_business', label: 'Google Business', iconColor: '#4285F4' },
  { id: 'mastodon', label: 'Mastodon', iconColor: '#6364FF' },
  { id: 'telegram', label: 'Telegram', iconColor: '#229ED9' },
];

export function PlatformPreviews({
  provider = 'instagram',
  accountName = 'Voxera',
  accountHandle = 'voxera_hq',
  profilePictureUrl,
  text,
  mediaUrls = [],
  linkPreview,
  onSelectProvider,
  availableProviders,
}: PlatformPreviewsProps) {
  const { t } = useI18n();
  // Only consider connected providers
  const connectedProvidersList = React.useMemo(() => {
    if (!availableProviders || availableProviders.length === 0) {
      return [];
    }
    return SUPPORTED_PREVIEW_PROVIDERS.filter((p) => {
      return (
        availableProviders.includes(p.id) ||
        (p.id === 'twitter' && (availableProviders.includes('x') || availableProviders.includes('twitter'))) ||
        (p.id === 'x' && (availableProviders.includes('twitter') || availableProviders.includes('x')))
      );
    });
  }, [availableProviders]);

  // Normalize provider alias (e.g. 'x' -> 'twitter')
  const initialProvider = provider === 'x' ? 'twitter' : provider.toLowerCase();
  const [activePlatform, setActivePlatform] = React.useState<string>(() => {
    if (connectedProvidersList.length > 0) {
      const match = connectedProvidersList.find(
        (p) => p.id === initialProvider || (initialProvider === 'x' && p.id === 'twitter') || (initialProvider === 'twitter' && p.id === 'x')
      );
      return match ? match.id : connectedProvidersList[0].id;
    }
    return initialProvider || 'instagram';
  });

  const [deviceViewport, setDeviceViewport] = React.useState<'mobile' | 'desktop'>('mobile');
  const [instaMode, setInstaMode] = React.useState<'feed' | 'reel'>('feed');
  const [youtubeMode, setYoutubeMode] = React.useState<'community' | 'video'>('community');

  // Synchronize when outer provider or connected accounts change
  React.useEffect(() => {
    if (connectedProvidersList.length > 0) {
      const normalized = provider === 'x' ? 'twitter' : provider.toLowerCase();
      const isConnected = connectedProvidersList.some(
        (p) => p.id === normalized || (normalized === 'x' && p.id === 'twitter') || (normalized === 'twitter' && p.id === 'x')
      );
      if (isConnected) {
        setActivePlatform(normalized === 'x' ? 'twitter' : normalized);
      } else {
        const fallback = connectedProvidersList[0].id;
        setActivePlatform(fallback);
        if (onSelectProvider) {
          onSelectProvider(fallback);
        }
      }
    }
  }, [provider, connectedProvidersList, onSelectProvider]);

  const handleSwitchPlatform = (pId: string) => {
    setActivePlatform(pId);
    if (onSelectProvider) {
      onSelectProvider(pId);
    }
  };

  const renderActivePreview = () => {
    const commonProps = {
      accountName,
      accountHandle,
      profilePictureUrl,
      text,
      mediaUrls,
      linkPreview,
    };

    switch (activePlatform) {
      case 'facebook':
        return <FacebookPreview {...commonProps} />;
      case 'instagram':
        return <InstagramPreview {...commonProps} mode={instaMode} />;
      case 'youtube':
        return <YouTubePreview {...commonProps} mode={youtubeMode} />;
      case 'linkedin':
        return <LinkedInPreview {...commonProps} />;
      case 'twitter':
      case 'x':
        return <XPreview {...commonProps} />;
      case 'tiktok':
        return <TikTokPreview {...commonProps} />;
      case 'threads':
        return <ThreadsPreview {...commonProps} />;
      case 'pinterest':
        return <PinterestPreview {...commonProps} />;
      case 'bluesky':
      case 'reddit':
      case 'google_business':
      case 'mastodon':
      case 'telegram':
        return <NetworkPreview network={activePlatform.replace('_', ' ')} {...commonProps} />;
      default:
        return <InstagramPreview {...commonProps} />;
    }
  };

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#eef0f4] dark:bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-200/80 bg-white px-4 py-3 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white"><T k="compose.preview" /></h3>
          <p className="text-[11px] text-slate-400"><T k="ui.composerPlatformPreviews.howThisLooksOnEach" /></p>
        </div>

        {/* Viewport Toggle */}
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setDeviceViewport('mobile')}
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              deviceViewport === 'mobile'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v16a2 2 0 002 2z" />
            </svg>
            <T k="ui.composerPlatformPreviews.mobile" />
          </button>
          <button
            type="button"
            onClick={() => setDeviceViewport('desktop')}
            className={`flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold transition ${
              deviceViewport === 'desktop'
                ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            <T k="ui.composerPlatformPreviews.desktop" />
          </button>
        </div>
      </div>

      {/* Platform Selector Tabs - Only for Connected Accounts */}
      {connectedProvidersList.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400 dark:border-slate-800">
          <T k="ui.composerPlatformPreviews.noConnectedAccountsToPreview" />
        </div>
      ) : (
        <div className="flex gap-1.5 overflow-x-auto px-4 py-3">
          {connectedProvidersList.map((p) => {
            const isActive =
              activePlatform === p.id ||
              (p.id === 'twitter' && activePlatform === 'x') ||
              (p.id === 'x' && activePlatform === 'twitter');

            return (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSwitchPlatform(p.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                  isActive
                    ? 'border-primary-600 bg-primary-50 text-primary-900 dark:border-primary-500 dark:bg-primary-950/50 dark:text-primary-200 shadow-xs'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:bg-slate-800'
                }`}
              >
                <ProviderBadge provider={p.id === 'twitter' ? 'x' : (p.id as any)} />
                <span><T k={p.label} /></span>
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" title={t('ui.composerPlatformPreviews.connectedAccount')} />
              </button>
            );
          })}
        </div>
      )}

      {/* Format Mode Selectors for Instagram & YouTube */}
      {activePlatform === 'instagram' && (
        <div className="flex items-center gap-2 px-4 pb-1 text-xs">
          <span className="text-[11px] font-semibold text-slate-400"><T k="ui.composerPlatformPreviews.layout" /></span>
          <button
            type="button"
            onClick={() => setInstaMode('feed')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              instaMode === 'feed'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <T k="ui.composerPlatformPreviews.squareFeedPost11" />
          </button>
          <button
            type="button"
            onClick={() => setInstaMode('reel')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              instaMode === 'reel'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <T k="ui.composerPlatformPreviews.reelStory916" />
          </button>
        </div>
      )}

      {activePlatform === 'youtube' && (
        <div className="flex items-center gap-2 px-4 pb-1 text-xs">
          <span className="text-[11px] font-semibold text-slate-400"><T k="ui.composerPlatformPreviews.postType" /></span>
          <button
            type="button"
            onClick={() => setYoutubeMode('community')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              youtubeMode === 'community'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <T k="ui.composerPlatformPreviews.communityPost" />
          </button>
          <span className="text-[11px] text-slate-500"><T k="ui.composerPlatformPreviews.youtubeDoesNotOfferCommunity" /></span>
          <button
            type="button"
            onClick={() => setYoutubeMode('video')}
            className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
              youtubeMode === 'video'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
            }`}
          >
            <T k="ui.composerPlatformPreviews.videoShorts" />
          </button>
        </div>
      )}

      {/* Main Preview Container */}
      <div className={`min-h-0 flex-1 overflow-y-auto p-4 ${deviceViewport === 'desktop' ? 'p-6' : 'p-3 sm:p-4'}`}>
        {renderActivePreview()}
      </div>
    </div>
  );
}
