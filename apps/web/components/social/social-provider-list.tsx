'use client';

import * as React from 'react';
import { ProviderBadge, Button } from '@voxera/ui';
import { SOCIAL_PROVIDERS } from '@voxera/constants';
import { socialApi } from '../../lib/api/social';

export function SocialProviderList() {
  const [connectingProvider, setConnectingProvider] = React.useState<string | null>(null);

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
      alert(err.message || `Failed to initiate connection with ${provider}`);
      setConnectingProvider(null);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {SOCIAL_PROVIDERS.map((provider) => (
        <div
          key={provider}
          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 hover:shadow-md dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <ProviderBadge provider={provider} />
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
                OAuth 2.0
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
              variant="outline"
              size="sm"
              className="w-full text-xs font-semibold"
              isLoading={connectingProvider === provider}
              onClick={() => handleConnect(provider)}
            >
              Connect {provider}
            </Button>
          </div>
        </div>
      ))}
    </div>
  );
}
