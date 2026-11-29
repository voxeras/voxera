'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ProviderBadge, Button, Dialog, Input } from '@voxera/ui';
import { socialApi } from '../../lib/api/social';
import { usePlanRoom } from '../../lib/billing/plan-room';
import { notify } from '@/lib/feedback/notify';

interface ProviderInfo {
  provider: string;
  displayName: string;
  isConfigured: boolean;
  features?: Record<string, boolean>;
}

export const DISTINCT_PROVIDERS = [
  'instagram',
  'facebook',
  'threads',
  'youtube',
  'linkedin',
  'x',
  'tiktok',
  'pinterest',
  'bluesky',
  'reddit',
  'google_business',
  'mastodon',
  'whatsapp',
  'telegram',
];

/** The API this web app talks to; OAuth callbacks and webhooks must be registered against it. */
const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');
const API_HOST = API_ORIGIN.replace(/^https?:\/\//, '');

const PROVIDER_ENV_MAP: Record<string, { id: string; secret: string; callback: string }> = {
  instagram: {
    id: 'INSTAGRAM_CLIENT_ID (Instagram App ID, not Facebook App ID)',
    secret: 'INSTAGRAM_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/instagram/callback`,
  },
  facebook: {
    id: 'FACEBOOK_CLIENT_ID (or META_CLIENT_ID)',
    secret: 'FACEBOOK_CLIENT_SECRET (or META_CLIENT_SECRET)',
    callback: `${API_ORIGIN}/api/v1/social/facebook/callback`,
  },
  threads: {
    id: 'THREADS_CLIENT_ID',
    secret: 'THREADS_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/threads/callback`,
  },
  youtube: {
    id: 'YOUTUBE_CLIENT_ID',
    secret: 'YOUTUBE_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/youtube/callback`,
  },
  linkedin: {
    id: 'LINKEDIN_CLIENT_ID',
    secret: 'LINKEDIN_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/linkedin/callback`,
  },
  x: {
    id: 'X_CLIENT_ID',
    secret: 'X_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/x/callback`,
  },
  tiktok: {
    id: 'TIKTOK_CLIENT_ID',
    secret: 'TIKTOK_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/tiktok/callback`,
  },
  bluesky: {
    id: 'No client id. Bluesky identifies Voxera from the callback URL.',
    secret: 'No client secret',
    callback: `${API_ORIGIN}/api/v1/social/bluesky/callback`,
  },
  reddit: {
    id: 'REDDIT_CLIENT_ID',
    secret: 'REDDIT_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/reddit/callback`,
  },
  google_business: {
    id: 'GOOGLE_BUSINESS_CLIENT_ID',
    secret: 'GOOGLE_BUSINESS_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/google_business/callback`,
  },
  mastodon: {
    id: 'No client id. The server registers Voxera when you connect.',
    secret: 'No client secret',
    callback: `${API_ORIGIN}/api/v1/social/mastodon/callback`,
  },
  whatsapp: {
    id: 'WHATSAPP_CLIENT_ID (or META_CLIENT_ID)',
    secret: 'WHATSAPP_CLIENT_SECRET (or META_CLIENT_SECRET)',
    callback: `${API_ORIGIN}/api/v1/social/whatsapp/callback`,
  },
  telegram: {
    id: 'No client id. Paste the bot token from BotFather.',
    secret: 'No client secret',
    callback: `${API_ORIGIN}/api/v1/social/telegram/connect`,
  },
  pinterest: {
    id: 'PINTEREST_CLIENT_ID',
    secret: 'PINTEREST_CLIENT_SECRET',
    callback: `${API_ORIGIN}/api/v1/social/pinterest/callback`,
  },
};

const PROVIDER_LABELS: Record<string, string> = {
  google_business: 'Google Business',
  bluesky: 'Bluesky',
  reddit: 'Reddit',
  mastodon: 'Mastodon',
  whatsapp: 'WhatsApp',
  telegram: 'Telegram',
};

export function SocialProviderList() {
  const { t } = useI18n();
  const router = useRouter();
  const { full } = usePlanRoom();
  const [connectingProvider, setConnectingProvider] = React.useState<string | null>(null);
  const [setupModalProvider, setSetupModalProvider] = React.useState<string | null>(null);
  const [mastodonHost, setMastodonHost] = React.useState('');
  const [showMastodon, setShowMastodon] = React.useState(false);
  const [botToken, setBotToken] = React.useState('');
  const [channel, setChannel] = React.useState('');
  const [showTelegram, setShowTelegram] = React.useState(false);

  // Onboarding links here with ?connect=<network> for networks that need extra details.
  const searchParams = useSearchParams();
  const connectParam = searchParams?.get('connect');
  React.useEffect(() => {
    if (connectParam === 'mastodon') setShowMastodon(true);
    if (connectParam === 'telegram') setShowTelegram(true);
  }, [connectParam]);

  const { data: providersData } = useQuery({
    queryKey: ['social', 'providers'],
    queryFn: () => socialApi.getProviders(),
  });

  const providersList = React.useMemo(() => {
    const rawList: ProviderInfo[] = Array.isArray(providersData)
      ? providersData
      : (providersData as any)?.providers || (providersData as any)?.data || [];

    const map = new Map<string, ProviderInfo>();
    for (const p of rawList) {
      if (p?.provider) map.set(p.provider.toLowerCase(), p);
    }
    return map;
  }, [providersData]);

  const getProviderInfo = React.useCallback(
    (provider: string): ProviderInfo | undefined => {
      const key = provider.toLowerCase();
      if (providersList.has(key)) return providersList.get(key);
      if (key === 'instagram' || key === 'facebook') return providersList.get('meta');
      if (key === 'twitter') return providersList.get('x');
      return undefined;
    },
    [providersList]
  );

  const handleConnect = async (provider: string, isConfigured: boolean) => {
    if (!isConfigured) {
      setSetupModalProvider(provider);
      return;
    }
    if (provider === 'mastodon') {
      setShowMastodon(true);
      return;
    }
    if (provider === 'telegram') {
      setShowTelegram(true);
      return;
    }

    try {
      setConnectingProvider(provider);
      const res = await socialApi.initiateConnect(provider);
      if (res?.authorizationUrl) {
        window.location.href = res.authorizationUrl;
      } else {
        throw new Error('No authorization URL returned from provider');
      }
    } catch (err: any) {
      const errCode = err?.code || err?.response?.data?.error?.code;
      if (errCode === 'SOCIAL_PROVIDER_NOT_CONFIGURED') {
        setSetupModalProvider(provider);
      } else {
        const msg =
          err?.response?.data?.error?.message ||
          err?.message ||
          `OAuth for ${provider} is not configured or failed to connect.`;
        notify.success(msg);
      }
      setConnectingProvider(null);
    }
  };

  const selectedEnvVars = setupModalProvider ? PROVIDER_ENV_MAP[setupModalProvider.toLowerCase()] : null;

  return (
    <>
      {full.socialAccounts ? (
        <p className="mb-3 text-sm text-amber-700 dark:text-amber-300">
          <T k="ui.socialProviderList.yourPlanIsAtIts" />
        </p>
      ) : null}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {DISTINCT_PROVIDERS.map((provider) => {
          const info = getProviderInfo(provider);
          const isConfigured = info ? info.isConfigured : false;

          return (
            <div
              key={provider}
              className="group relative flex flex-col justify-between rounded-3xl border border-slate-200/90 bg-white p-5 shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-indigo-400/50 hover:shadow-md dark:border-slate-800/90 dark:bg-slate-900/90 dark:hover:border-indigo-500/40"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <ProviderBadge provider={provider} />
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider rounded-full px-2.5 py-0.5 border ${
                      isConfigured
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/50 dark:border-emerald-900/60 dark:text-emerald-300'
                        : 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/50 dark:border-amber-900/60 dark:text-amber-300'
                    }`}
                  >
                    {isConfigured ? 'Ready' : 'Setup Required'}
                  </span>
                </div>
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                    {PROVIDER_LABELS[provider] || provider}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    {provider === 'facebook'
                      ? 'Connect Pages with Facebook Login. Refresh after you create a new Page.'
                      : provider === 'instagram'
                      ? 'Professional/Creator accounts via Facebook Login (or Instagram Login if an Instagram App ID is set).'
                      : 'Connect your brand page, profile, or creator channel.'}
                  </p>
                </div>
              </div>

              <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800/80">
                <Button
                  variant={isConfigured ? 'default' : 'secondary'}
                  size="sm"
                  className={`w-full text-xs font-bold rounded-xl ${
                    isConfigured
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                  isLoading={connectingProvider === provider}
                  disabled={full.socialAccounts}
                  title={full.socialAccounts ? 'Your plan is at its social account limit. Upgrade to connect another.' : undefined}
                  onClick={() => handleConnect(provider, isConfigured)}
                >
                  {isConfigured ? `Connect ${provider}` : `Setup ${provider}`}
                </Button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Provider Setup Instructions Dialog */}
      <Dialog
        isOpen={Boolean(setupModalProvider)}
        onClose={() => setSetupModalProvider(null)}
        title={
          setupModalProvider
            ? `Configure ${setupModalProvider.charAt(0).toUpperCase() + setupModalProvider.slice(1)} OAuth`
            : 'Configure OAuth Provider'
        }
        description="OAuth credentials are required on the server to enable channel linking."
        footer={
          <Button variant="default" size="sm" onClick={() => setSetupModalProvider(null)}>
            <T k="ui.socialProviderList.gotIt" />
          </Button>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-lg bg-amber-50 p-3.5 border border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200">
            <p className="font-semibold"><T k="ui.socialProviderList.serverEnvironmentVariablesNeeded" /></p>
            <p className="mt-1 text-[11px] opacity-90">
              To connect real accounts with {setupModalProvider}, add the following credentials to your
              Render environment variables dashboard or <code>.env</code>{' '}<T k="ui.socialProviderList.file" />
            </p>
          </div>

          {setupModalProvider === 'facebook' ? (
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3.5 text-[11px] text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
              <p className="font-semibold"><T k="ui.socialProviderList.facebookDeveloperConsoleRequired" /></p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 opacity-90">
                <li><T k="ui.socialProviderList.openYourAppAtDevelopers" /></li>
                <li><T k="ui.socialProviderList.turnOnClientOauthLogin" /></li>
                <li>
                  <T k="ui.socialProviderList.underValidOauthRedirectUris" />
                </li>
              </ol>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                {selectedEnvVars?.callback}
              </code>
              <p className="mt-2 opacity-90">
                <T k="ui.socialProviderList.alsoAddAppDomain" />{' '}<span className="font-mono">{API_HOST}</span>{' '}<T k="ui.socialProviderList.andYourWebAppDomain" />
              </p>
              <p className="mt-2 font-semibold"><T k="ui.socialProviderList.webhooksInbox" /></p>
              <p className="mt-1 opacity-90">
                <T k="ui.socialProviderList.inWebhooksUseThisCallback" />
              </p>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                {API_ORIGIN}/api/v1/webhooks/facebook
              </code>
            </div>
          ) : null}

          {setupModalProvider === 'instagram' ? (
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3.5 text-[11px] text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
              <p className="font-semibold"><T k="ui.socialProviderList.instagramAppIdDifferentFrom" /></p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 opacity-90">
                <li>
                  <T k="ui.socialProviderList.openDevelopersFacebookComYour" />
                </li>
                <li>
                  <T k="ui.socialProviderList.copyTheInstagramAppId" />
                </li>
                <li>
                  <T k="ui.socialProviderList.underOauthRedirectUrisAdd" />
                </li>
              </ol>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                {selectedEnvVars?.callback}
              </code>
              <p className="mt-2 opacity-90">
                <T k="ui.socialProviderList.untilThoseInstagramAppCredentials" />
              </p>
              <p className="mt-2 font-semibold"><T k="ui.socialProviderList.webhooksInbox" /></p>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                {API_ORIGIN}/api/v1/webhooks/instagram
              </code>
            </div>
          ) : null}

          {selectedEnvVars && (
            <div className="space-y-2 rounded-lg bg-slate-950 p-3 font-mono text-[11px] text-slate-200">
              <div className="flex justify-between">
                <span className="text-primary-400">{selectedEnvVars.id}</span>
                <span className="text-slate-500">=your_client_id</span>
              </div>
              <div className="flex justify-between">
                <span className="text-primary-400">{selectedEnvVars.secret}</span>
                <span className="text-slate-500">=your_client_secret</span>
              </div>
              <div className="flex justify-between">
                <span className="text-primary-400">{selectedEnvVars.callback}</span>
                <span className="text-slate-500">
                  ={API_ORIGIN}/api/v1/social/{setupModalProvider?.toLowerCase()}/callback
                </span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Once added, restart the backend service and this provider will automatically change to{' '}
            <strong className="text-emerald-600 dark:text-emerald-400"><T k="ui.socialProviderList.ready" /></strong>{' '}<T k="ui.socialProviderList.status" />
          </p>
        </div>
      </Dialog>

      <Dialog isOpen={showMastodon} onClose={() => setShowMastodon(false)} title={t('ui.socialProviderList.connectMastodon')} description="Enter the server address. Voxera registers itself there, then opens the login.">
        <div className="space-y-3">
          <Input label={t('ui.socialProviderList.server')} value={mastodonHost} placeholder={t('ui.socialProviderList.mastodonSocial')} onChange={(event) => setMastodonHost(event.target.value)} />
          <Button
            onClick={async () => {
              setConnectingProvider('mastodon');
              try {
                const res = await socialApi.initiateConnect('mastodon', undefined, { instance: mastodonHost });
                if (res?.authorizationUrl) window.location.href = res.authorizationUrl;
              } catch (err: any) {
                notify.error(err?.message || 'Mastodon did not start the login.');
                setConnectingProvider(null);
              }
            }}
          >
            <T k="ui.socialProviderList.continue" />
          </Button>
        </div>
      </Dialog>

      <Dialog isOpen={showTelegram} onClose={() => setShowTelegram(false)} title={t('ui.socialProviderList.connectTelegram')} description="The bot must already be an administrator of the channel.">
        <div className="space-y-3">
          <Input label={t('ui.socialProviderList.botToken')} value={botToken} onChange={(event) => setBotToken(event.target.value)} />
          <Input label={t('ui.youtube.channel')} value={channel} placeholder={t('ui.socialProviderList.channel')} onChange={(event) => setChannel(event.target.value)} />
          <Button
            onClick={async () => {
              setConnectingProvider('telegram');
              try {
                const res = await socialApi.connectTelegram(botToken, channel);
                router.push(`/social?connectionSessionId=${res.sessionId}&provider=telegram`);
              } catch (err: any) {
                notify.error(err?.message || 'Telegram did not accept that bot.');
                setConnectingProvider(null);
              }
            }}
          >
            <T k="ui.socialProviderList.connectChannel" />
          </Button>
        </div>
      </Dialog>
    </>
  );
}
