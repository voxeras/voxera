'use client';

import * as React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSocialAccounts, useDisconnectSocialAccount } from '../../../lib/query/hooks/use-social';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { SocialProviderList } from '../../../components/social/social-provider-list';
import { ConnectedAccountCard } from '../../../components/social/connected-account-card';
import { socialApi } from '../../../lib/api/social';
import { Spinner, EmptyState } from '@voxera/ui';

export default function SocialAccountsPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const connectionSessionId = searchParams.get('connectionSessionId');
  const providerParam = searchParams.get('provider');
  const { activeWorkspace } = useTenantStore();
  const { data: accounts = [], isLoading, refetch } = useSocialAccounts();
  const disconnectMutation = useDisconnectSocialAccount();
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  // Auto-confirm session if redirected back from OAuth callback
  React.useEffect(() => {
    if (connectionSessionId && !isConfirming) {
      setIsConfirming(true);
      socialApi
        .getSession(connectionSessionId)
        .then(async (session) => {
          const discovered = session?.discoveredAccounts || [];
          const accountIds = discovered.map((a: any) => a.providerAccountId);
          if (accountIds.length > 0) {
            const currentWsId = activeWorkspace?._id || (activeWorkspace as any)?.id;
            const workspaceAssignments = currentWsId
              ? accountIds.map((id: string) => ({ providerAccountId: id, workspaceIds: [currentWsId] }))
              : undefined;

            await socialApi.confirmSession(connectionSessionId, {
              accountIds,
              workspaceAssignments,
            });
            await refetch();
            setSuccessMessage(`Successfully connected ${providerParam || 'social'} channel!`);
          }
        })
        .catch(() => {
          // Session might already be confirmed or expired
        })
        .finally(() => {
          setIsConfirming(false);
          router.replace('/social');
        });
    }
  }, [connectionSessionId, providerParam, isConfirming, activeWorkspace, refetch, router]);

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

        {successMessage && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-50 p-3.5 border border-emerald-200 text-xs font-semibold text-emerald-800 dark:bg-emerald-950/50 dark:border-emerald-900 dark:text-emerald-200">
            <span>🎉 {successMessage}</span>
            <button
              type="button"
              onClick={() => setSuccessMessage(null)}
              className="text-emerald-600 hover:text-emerald-800 dark:text-emerald-400"
            >
              ✕
            </button>
          </div>
        )}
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
