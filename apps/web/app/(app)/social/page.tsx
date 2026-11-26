'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { useSocialAccounts, useDisconnectSocialAccount } from '../../../lib/query/hooks/use-social';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { SocialProviderList } from '../../../components/social/social-provider-list';
import { ConnectedAccountCard } from '../../../components/social/connected-account-card';
import { socialApi } from '../../../lib/api/social';
import { planUpgradeMessage } from '../../../lib/billing/plan-error';
import { Spinner, EmptyState, Button } from '@voxera/ui';
import { apiClient } from '../../../lib/api/client';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { notify } from '@/lib/feedback/notify';

function SnapchatConnect() {
  const [note, setNote] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);

  React.useEffect(() => {
    apiClient
      .get<{ available?: boolean; connected?: boolean; note?: string | null }>('/api/v1/snapchat/status')
      .then((data) => {
        if (data.note) setNote(data.note);
        else if (!data.available) setNote('Snapchat stays hidden until SNAPCHAT_CLIENT_ID is set.');
      })
      .catch((err: Error) => setNote(err.message || 'Snapchat stays hidden until SNAPCHAT_CLIENT_ID is set.'));
  }, []);

  const connect = async () => {
    setBusy(true);
    setNote(null);
    try {
      const data = await apiClient.get<{ authorizationUrl?: string; note?: string }>('/api/v1/snapchat/connect');
      if (data.authorizationUrl) {
        window.location.href = data.authorizationUrl;
        return;
      }
      setNote(data.note || 'Snapchat stays hidden until SNAPCHAT_CLIENT_ID is set.');
    } catch (err: any) {
      setNote(err?.message || 'Snapchat stays hidden until SNAPCHAT_CLIENT_ID is set.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-sm font-bold text-slate-900 dark:text-white">Snapchat</h3>
      <p className="mt-1 text-xs text-slate-500">
        Connect only when SNAPCHAT_CLIENT_ID is configured. Otherwise this stays disconnected.
      </p>
      {note ? <p className="mt-2 text-xs text-slate-500">{note}</p> : null}
      <Button className="mt-3" size="sm" variant="outline" isLoading={busy} onClick={connect}>
        Connect Snapchat
      </Button>
    </div>
  );
}

function SocialAccountsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const connectionSessionId = searchParams.get('connectionSessionId');
  const providerParam = searchParams.get('provider');
  const errorParam = searchParams.get('error');
  const cancelledParam = searchParams.get('cancelled') === '1';
  const { activeWorkspace } = useTenantStore();
  const { data: accounts = EMPTY_LIST, isLoading, refetch, isError: loadFailed, error: loadError } = useSocialAccounts();
  const disconnectMutation = useDisconnectSocialAccount();
  const [isConfirming, setIsConfirming] = React.useState(false);
  const [isRefreshingMeta, setIsRefreshingMeta] = React.useState(false);
  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(
    cancelledParam ? null : errorParam
  );
  const [cancelledMessage, setCancelledMessage] = React.useState<string | null>(
    cancelledParam ? errorParam || 'Connection was cancelled. No account was linked.' : null
  );

  React.useEffect(() => {
    if (cancelledParam) {
      setCancelledMessage(errorParam || 'Connection was cancelled. No account was linked.');
      setErrorMessage(null);
      return;
    }
    if (errorParam) {
      setErrorMessage(errorParam);
    }
  }, [errorParam, cancelledParam]);

  React.useEffect(() => {
    if (!connectionSessionId || isConfirming) return;
    const currentWsId = activeWorkspace?._id || (activeWorkspace as any)?.id;
    if (!currentWsId) return;

    setIsConfirming(true);
    socialApi
      .getSession(connectionSessionId)
      .then(async (session) => {
        const discovered = session?.discoveredAccounts || [];
        const accountIds = discovered.map((a: any) => a.providerAccountId);
        if (accountIds.length > 0) {
          const workspaceAssignments = accountIds.map((id: string) => ({
            providerAccountId: id,
            workspaceIds: [currentWsId],
          }));

          await socialApi.confirmSession(connectionSessionId, {
            accountIds,
            workspaceAssignments,
          });
          await refetch();
          setSuccessMessage(`Successfully connected ${providerParam || 'social'} channel!`);
        }
      })
      .catch((err: any) => {
        setErrorMessage(planUpgradeMessage(err, 'Could not finish connecting this channel. Please try again.'));
      })
      .finally(() => {
        setIsConfirming(false);
        router.replace('/social');
      });
  }, [connectionSessionId, providerParam, isConfirming, activeWorkspace, refetch, router]);

  const handleDisconnect = async (accountId: string) => {
    try {
      await disconnectMutation.mutateAsync(accountId);
    } catch (err: any) {
      notify.error(err.message || 'Failed to disconnect account');
    }
  };

  const hasMetaAccounts = accounts.some((acc) =>
    ['facebook', 'instagram', 'meta'].includes(String(acc.provider).toLowerCase())
  );

  const handleRefreshMeta = async () => {
    try {
      setIsRefreshingMeta(true);
      const result = await socialApi.refreshMeta();
      if (result?.sessionId) {
        router.replace(
          `/social?connectionSessionId=${result.sessionId}&provider=${result.provider || 'facebook'}`
        );
        return;
      }
      setErrorMessage('No Facebook Pages or Instagram accounts were returned. Try Connect Facebook again.');
    } catch (err: any) {
      const msg = err?.message || 'Could not refresh Facebook Pages.';
      if (msg.toLowerCase().includes('reconnect') || msg.toLowerCase().includes('user token')) {
        try {
          const res = await socialApi.initiateConnect('facebook');
          if (res?.authorizationUrl) {
            window.location.href = res.authorizationUrl;
            return;
          }
        } catch {
          // Fall through to the message below
        }
      }
      setErrorMessage(msg);
    } finally {
      setIsRefreshingMeta(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
          <T k="pages.social" />
        </h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Connect Facebook Pages with Facebook Login. Instagram Professional accounts are linked through
          that same login unless a separate Instagram App ID is configured. Inbox uses Meta webhooks;
          insights sync on a schedule. New Pages appear after you refresh or reconnect.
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

        {cancelledMessage && (
          <div className="mt-3 flex items-center justify-between rounded-xl bg-slate-50 p-3.5 border border-slate-200 text-xs font-medium text-slate-700 dark:bg-slate-900 dark:border-slate-800 dark:text-slate-200">
            <span>{cancelledMessage}</span>
            <button
              type="button"
              onClick={() => {
                setCancelledMessage(null);
                router.replace('/social');
              }}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              ✕
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mt-3 rounded-2xl bg-rose-50/90 p-4 border border-rose-200 text-xs text-rose-900 dark:bg-rose-950/40 dark:border-rose-900/60 dark:text-rose-200 space-y-3 shadow-xs">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="text-base">⚠️</span>
                <span className="font-bold text-slate-900 dark:text-white capitalize">
                  {providerParam ? `${providerParam} Connection Alert` : 'Channel Connection Notice'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setErrorMessage(null);
                  router.replace('/social');
                }}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold"
              >
                ✕
              </button>
            </div>

            <p className="text-[12px] leading-relaxed opacity-90">{errorMessage}</p>

            {(providerParam === 'youtube' || errorMessage.toLowerCase().includes('youtube')) && (
              <div className="pt-2 flex flex-wrap items-center gap-2 border-t border-rose-200/60 dark:border-rose-900/40">
                <a
                  href="https://www.youtube.com/create_channel"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold hover:bg-rose-700 transition shadow-xs"
                >
                  <span>📺 Create YouTube Channel</span>
                  <span className="text-[10px]">↗</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    setErrorMessage(null);
                    router.replace('/social');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium hover:bg-white/60 dark:hover:bg-slate-800/60 transition"
                >
                  Dismiss
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Connected Accounts Section */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Connected Channels ({accounts.length})
          </h2>
          {hasMetaAccounts ? (
            <Button
              variant="outline"
              size="sm"
              className="text-xs"
              isLoading={isRefreshingMeta}
              onClick={handleRefreshMeta}
            >
              Refresh Facebook & Instagram
            </Button>
          ) : null}
        </div>

        {loadFailed ? (
        <QueryErrorState error={loadError} what="your channels" onRetry={() => refetch()} />
      ) : isLoading ? (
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
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Available Social Platforms
        </h2>
        <SocialProviderList />
      </div>

      <SnapchatConnect />
    </div>
  );
}

export default function SocialAccountsPage() {
  return (
    <React.Suspense
      fallback={
        <div className="flex h-64 items-center justify-center">
          <Spinner size="lg" color="primary" />
        </div>
      }
    >
      <SocialAccountsContent />
    </React.Suspense>
  );
}
