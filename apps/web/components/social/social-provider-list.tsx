'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ProviderBadge, Button } from '@voxera/ui';
import { SOCIAL_PROVIDERS } from '@voxera/constants';
import { socialApi } from '../../lib/api/social';

interface ProviderInfo {
  provider: string;
  displayName: string;
  isConfigured: boolean;
  features?: Record<string, boolean>;
}

export function SocialProviderList() {
  const [connectingProvider, setConnectingProvider] = React.useState<string | null>(null);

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

  const handleConnect = async (provider: string) => {
    try {
      setConnectingProvider(provider);
      const res = await socialApi.initiateConnect(provider);
      if (res?.authorizationUrl) {
        window.location.href = res.authorizationUrl;
      } else {
        throw new Error('No authorization URL returned from provider');
      }
    } catch (err: any) {
      const msg =
        err?.response?.data?.error?.message ||
        err?.message ||
        `OAuth for ${provider} is not configured or failed to connect.`;
      alert(msg);
      setConnectingProvider(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {SOCIAL_PROVIDERS.map((provider) => {
        const info = providersList.get(provider.toLowerCase());
        const isConfigured = info ? info.isConfigured : true;

        return (
          <div
            key={provider}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <ProviderBadge provider={provider} />
                <span
                  className={`text-[10px] font-semibold uppercase tracking-wider rounded-full px-2 py-0.5 ${
                    isConfigured
                      ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                      : 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300'
                  }`}
                >
                  {isConfigured ? 'Ready' : 'Setup Required'}
                </span>
              </div>
              <div>
                <h4 className="text-sm font-bold capitalize text-slate-900 dark:text-white">
                  {provider}
                </h4>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  Connect your brand page, profile, or creator channel.
                </p>
              </div>
            </div>

            <div className="mt-5 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button
                variant={isConfigured ? 'outline' : 'ghost'}
                size="sm"
                className="w-full text-xs font-semibold"
                isLoading={connectingProvider === provider}
                onClick={() => handleConnect(provider)}
              >
                Connect {provider}
              </Button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
