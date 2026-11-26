'use client';

import * as React from 'react';
import Link from 'next/link';
import { useSocialAccounts } from '../../lib/query/hooks/use-social';
import { studioApi } from '../../lib/api/studios';
import { Button, Spinner } from '@voxera/ui';
import type { SocialProviderAccount } from '@voxera/types';
import { useI18n } from '../../lib/i18n/provider';
import { EMPTY_LIST } from '@/lib/query/empty';

interface StudioContextValue {
  provider: string;
  accountId: string;
  accounts: SocialProviderAccount[];
  setAccountId: (id: string) => void;
  capabilities: any;
}

const StudioContext = React.createContext<StudioContextValue | null>(null);

export function useStudio() {
  const value = React.useContext(StudioContext);
  if (!value) throw new Error('Studio is only available inside a studio page');
  return value;
}

export function StudioShell({
  provider,
  providers,
  title,
  description,
  storageKey,
  children,
}: {
  provider: string;
  providers: string[];
  title: string;
  description: string;
  storageKey: string;
  children: React.ReactNode;
}) {
  const { data: accounts = EMPTY_LIST, isLoading } = useSocialAccounts();
  const { t } = useI18n();
  const matches = React.useMemo(
    () => accounts.filter((account) => providers.includes(account.provider) && account.status === 'active'),
    [accounts, providers]
  );
  const [accountId, setAccountIdState] = React.useState('');
  const [capabilities, setCapabilities] = React.useState<any>(null);

  React.useEffect(() => {
    if (!matches.length) return;
    const stored = window.localStorage.getItem(storageKey);
    const next = matches.some((account) => account._id === stored) ? stored! : matches[0]._id;
    setAccountIdState(next);
  }, [matches, storageKey]);

  React.useEffect(() => {
    if (!accountId) return;
    studioApi.capabilities(provider, accountId).then(setCapabilities).catch(() => setCapabilities({}));
  }, [provider, accountId]);

  const setAccountId = (id: string) => {
    setAccountIdState(id);
    window.localStorage.setItem(storageKey, id);
  };

  if (isLoading) {
    return (
      <div className="flex h-64 items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!matches.length) {
    return (
      <div className="mx-auto max-w-lg rounded-2xl border border-dashed border-slate-300 p-8 text-center dark:border-slate-700">
        <h2 className="text-lg font-semibold text-ink">{t('studios.connect', { name: title })}</h2>
        <p className="mt-2 text-sm text-slate-500">{description}</p>
        <Link href="/social" className="mt-4 inline-block text-sm font-semibold text-indigo-600">
          {t('common.connect')}
        </Link>
      </div>
    );
  }

  return (
    <StudioContext.Provider value={{ provider, accountId, accounts: matches, setAccountId, capabilities }}>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">{description}</p>
          </div>
          <label className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            {t('common.account')}
            <select
              className="mt-1 block h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm dark:border-slate-700 dark:bg-slate-950"
              value={accountId}
              onChange={(event) => setAccountId(event.target.value)}
            >
              {matches.map((account) => (
                <option key={account._id} value={account._id}>
                  {account.displayName || account.username}
                </option>
              ))}
            </select>
          </label>
        </div>
        {capabilities?.reconnectMessage ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <span>{capabilities.reconnectMessage}</span>
            <Link href="/social">
              <Button size="sm" variant="outline">
                {t('common.reconnect')}
              </Button>
            </Link>
          </div>
        ) : null}
        {accountId ? children : <Spinner />}
      </div>
    </StudioContext.Provider>
  );
}
