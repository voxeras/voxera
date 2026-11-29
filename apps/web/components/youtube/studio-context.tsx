'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { useSocialAccounts } from '../../lib/query/hooks/use-social';
import { youtubeApi } from '../../lib/api/youtube';
import { Spinner } from '@voxera/ui';
import type { SocialProviderAccount } from '@voxera/types';
import { EMPTY_LIST } from '@/lib/query/empty';

const STORAGE_KEY = 'voxera.youtube.account';

interface StudioContextValue {
  accountId: string;
  accounts: SocialProviderAccount[];
  setAccountId: (id: string) => void;
  capabilities: { monetary: boolean; memberships: boolean } | null;
}

const StudioContext = React.createContext<StudioContextValue | null>(null);

export function useYoutubeStudio() {
  const value = React.useContext(StudioContext);
  if (!value) throw new Error('YouTube Studio is only available inside the studio layout');
  return value;
}

export function YoutubeStudioProvider({ children }: { children: React.ReactNode }) {
  const { data: accounts = EMPTY_LIST, isLoading } = useSocialAccounts();
  const channels = React.useMemo(
    () => accounts.filter((account) => account.provider === 'youtube' && account.status === 'active'),
    [accounts]
  );
  const [accountId, setAccountIdState] = React.useState('');
  const [capabilities, setCapabilities] = React.useState<StudioContextValue['capabilities']>(null);

  React.useEffect(() => {
    if (!channels.length) return;
    const stored = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
    const next = channels.some((channel) => channel._id === stored) ? stored! : channels[0]._id;
    setAccountIdState(next);
  }, [channels]);

  React.useEffect(() => {
    if (!accountId) return;
    youtubeApi.capabilities(accountId).then(setCapabilities).catch(() => setCapabilities(null));
  }, [accountId]);

  const setAccountId = (id: string) => {
    setAccountIdState(id);
    window.localStorage.setItem(STORAGE_KEY, id);
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!channels.length) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white"><T k="ui.youtubeStudioContext.connectAYoutubeChannel" /></h2>
        <p className="mt-2 text-sm text-slate-500">
          <T k="ui.youtubeStudioContext.youtubeStudioUsesTheChannel" />
        </p>
        <Link href="/social" className="mt-4 inline-block text-sm font-semibold text-red-600">
          <T k="ui.youtubeStudioContext.connectYoutube" />
        </Link>
      </div>
    );
  }

  return (
    <StudioContext.Provider value={{ accountId, accounts: channels, setAccountId, capabilities }}>
      {accountId ? children : <Spinner />}
    </StudioContext.Provider>
  );
}
