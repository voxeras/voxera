'use client';

import * as React from 'react';
import { useSocialAccounts, useDisconnectSocialAccount } from '../../../lib/query/hooks/use-social';
import { SocialProviderList } from '../../../components/social/social-provider-list';
import { ConnectedAccountCard } from '../../../components/social/connected-account-card';
import { Spinner, EmptyState } from '@voxera/ui';

export default function SocialAccountsPage() {
  const { data: accounts = [], isLoading } = useSocialAccounts();
  const disconnectMutation = useDisconnectSocialAccount();

  const handleDisconnect = async (accountId: string) => {
    try {
      await disconnectMutation.mutateAsync(accountId);
    } catch (err: any) {
      alert(err.message || 'Failed to disconnect account');
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
          Social Accounts Hub
        </h1>
        <p className="text-xs text-slate-500">
          Connect and manage brand channels across all 7 supported social platforms.
        </p>
      </div>

      {/* Connected Accounts Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
            Connected Channels ({accounts.length})
          </h2>
        </div>

        {isLoading ? (
          <div className="flex h-40 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            <Spinner size="md" color="primary" />
          </div>
        ) : accounts.length === 0 ? (
          <EmptyState
            title="No connected channels"
            description="Authorize your first social media channel below to start scheduling and publishing."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {accounts.map((acc) => (
              <ConnectedAccountCard
                key={acc._id}
                account={acc}
                onDisconnect={handleDisconnect}
              />
            ))}
          </div>
        )}
      </div>

      {/* Connect New Channel Section */}
      <div className="space-y-4">
        <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500">
          Available Social Platforms
        </h2>
        <SocialProviderList />
      </div>
    </div>
  );
}
