'use client';

import * as React from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ProviderBadge, Button, Dialog } from '@voxera/ui';
import { socialApi } from '../../lib/api/social';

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
];

const PROVIDER_ENV_MAP: Record<string, { id: string; secret: string; callback: string }> = {
  instagram: {
    id: 'INSTAGRAM_CLIENT_ID (Instagram App ID, not Facebook App ID)',
    secret: 'INSTAGRAM_CLIENT_SECRET',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/instagram/callback',
  },
  facebook: {
    id: 'FACEBOOK_CLIENT_ID (or META_CLIENT_ID)',
    secret: 'FACEBOOK_CLIENT_SECRET (or META_CLIENT_SECRET)',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/facebook/callback',
  },
  threads: {
    id: 'THREADS_CLIENT_ID',
    secret: 'THREADS_CLIENT_SECRET',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/threads/callback',
  },
  youtube: {
    id: 'YOUTUBE_CLIENT_ID',
    secret: 'YOUTUBE_CLIENT_SECRET',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/youtube/callback',
  },
  linkedin: {
    id: 'LINKEDIN_CLIENT_ID',
    secret: 'LINKEDIN_CLIENT_SECRET',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/linkedin/callback',
  },
  x: {
    id: 'X_CLIENT_ID',
    secret: 'X_CLIENT_SECRET',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/x/callback',
  },
  tiktok: {
    id: 'TIKTOK_CLIENT_ID',
    secret: 'TIKTOK_CLIENT_SECRET',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/tiktok/callback',
  },
  pinterest: {
    id: 'PINTEREST_CLIENT_ID',
    secret: 'PINTEREST_CLIENT_SECRET',
    callback: 'https://voxera-api-wuvl.onrender.com/api/v1/social/pinterest/callback',
  },
};

export function SocialProviderList() {
  const [connectingProvider, setConnectingProvider] = React.useState<string | null>(null);
  const [setupModalProvider, setSetupModalProvider] = React.useState<string | null>(null);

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
        alert(msg);
      }
      setConnectingProvider(null);
    }
  };

  const queryClient = useQueryClient();
  const [isConnectingSandbox, setIsConnectingSandbox] = React.useState(false);

  const handleConnectSandbox = async (provider: string) => {
    try {
      setIsConnectingSandbox(true);
      await socialApi.connectSandboxAccount({ provider });
      await queryClient.invalidateQueries({ queryKey: ['social', 'accounts'] });
      setSetupModalProvider(null);
    } catch (err: any) {
      alert(err.message || 'Failed to connect sandbox channel');
    } finally {
      setIsConnectingSandbox(false);
    }
  };

  const selectedEnvVars = setupModalProvider ? PROVIDER_ENV_MAP[setupModalProvider.toLowerCase()] : null;

  return (
    <>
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
                  <h4 className="text-sm font-semibold capitalize text-slate-900 dark:text-white">
                    {provider}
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
          <div className="flex items-center justify-between w-full gap-2">
            <Button
              variant="outline"
              size="sm"
              isLoading={isConnectingSandbox}
              onClick={() => setupModalProvider && handleConnectSandbox(setupModalProvider)}
            >
              Connect Sandbox {setupModalProvider ? setupModalProvider.charAt(0).toUpperCase() + setupModalProvider.slice(1) : 'Channel'}
            </Button>
            <Button variant="default" size="sm" onClick={() => setSetupModalProvider(null)}>
              Got it
            </Button>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <div className="rounded-lg bg-amber-50 p-3.5 border border-amber-200 text-amber-900 dark:bg-amber-950/40 dark:border-amber-900 dark:text-amber-200">
            <p className="font-semibold">Server Environment Variables Needed</p>
            <p className="mt-1 text-[11px] opacity-90">
              To connect real accounts with {setupModalProvider}, add the following credentials to your
              Render environment variables dashboard or <code>.env</code> file:
            </p>
          </div>

          {setupModalProvider === 'facebook' ? (
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3.5 text-[11px] text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
              <p className="font-semibold">Facebook Developer Console (required)</p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 opacity-90">
                <li>Open your app at developers.facebook.com → Facebook Login → Settings.</li>
                <li>Turn on Client OAuth Login and Web OAuth Login.</li>
                <li>
                  Under Valid OAuth Redirect URIs, add this URL exactly (no trailing slash):
                </li>
              </ol>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                {selectedEnvVars?.callback}
              </code>
              <p className="mt-2 opacity-90">
                Also add App Domain <span className="font-mono">voxera-api-wuvl.onrender.com</span> and
                your web app domain. If the app is in Development mode, add your Facebook user as an
                Admin/Developer/Tester.
              </p>
              <p className="mt-2 font-semibold">Webhooks (inbox)</p>
              <p className="mt-1 opacity-90">
                In Webhooks, use this callback and subscribe the Page to messages and feed:
              </p>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                https://voxera-api-wuvl.onrender.com/api/v1/webhooks/facebook
              </code>
            </div>
          ) : null}

          {setupModalProvider === 'instagram' ? (
            <div className="rounded-lg border border-sky-200 bg-sky-50 p-3.5 text-[11px] text-sky-950 dark:border-sky-900 dark:bg-sky-950/40 dark:text-sky-100">
              <p className="font-semibold">Instagram App ID (different from Facebook App ID)</p>
              <ol className="mt-2 list-decimal space-y-1 pl-4 opacity-90">
                <li>
                  Open developers.facebook.com → your app → Instagram → API setup with Instagram
                  login → Business login settings.
                </li>
                <li>
                  Copy the Instagram App ID and Instagram App Secret. Do not reuse the Facebook App
                  ID at the top of the dashboard — that produces Instagram’s “page isn’t available”
                  screen.
                </li>
                <li>
                  Under OAuth redirect URIs, add this URL exactly (no trailing slash):
                </li>
              </ol>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                {selectedEnvVars?.callback}
              </code>
              <p className="mt-2 opacity-90">
                Until those Instagram App credentials are set, Connect Instagram uses Facebook Login
                so the account can still be linked. The Instagram account must be Professional or
                Creator and linked to a Facebook Page.
              </p>
              <p className="mt-2 font-semibold">Webhooks (inbox)</p>
              <code className="mt-2 block break-all rounded-md bg-white/80 px-2 py-1.5 font-mono text-[10px] dark:bg-slate-950/60">
                https://voxera-api-wuvl.onrender.com/api/v1/webhooks/instagram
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
                  =https://voxera-api-wuvl.onrender.com/api/v1/social/{setupModalProvider?.toLowerCase()}/callback
                </span>
              </div>
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Once added, restart the backend service and this provider will automatically change to{' '}
            <strong className="text-emerald-600 dark:text-emerald-400">Ready</strong> status.
          </p>
        </div>
      </Dialog>
    </>
  );
}
