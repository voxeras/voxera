'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useWorkspace, useWorkspaceMembers, useDeleteWorkspace } from '../../../../lib/query/hooks/use-workspaces';
import { useWorkspaceSocialConnections } from '../../../../lib/query/hooks/use-social';
import { ConnectedAccountCard } from '../../../../components/social/connected-account-card';
import { DangerZone } from '../../../../components/settings/danger-zone';
import { Badge, Button, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { ApiClientError } from '@/lib/api/errors';
import { notify } from '@/lib/feedback/notify';

export default function WorkspaceDetailPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const workspaceId = params.workspaceId as string;

  const { data: workspace, isLoading: loadingWs, isError: loadFailed, error: loadError, refetch: retryLoad } = useWorkspace(workspaceId);
  const { data: members = EMPTY_LIST, isLoading: loadingMembers } = useWorkspaceMembers(workspaceId);
  const { data: connections = EMPTY_LIST } = useWorkspaceSocialConnections();
  const deleteMutation = useDeleteWorkspace();

  if (loadingWs) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  // A failed request is not the same as "doesn't exist": only a 404 should say Not Found.
  if (loadFailed && !(loadError instanceof ApiClientError && loadError.statusCode === 404)) {
    return <QueryErrorState error={loadError} what="this workspace" onRetry={() => retryLoad()} />;
  }

  if (!workspace) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.workspacesWorkspaceId.workspaceNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/workspaces')}>
          <T k="ui.workspacesWorkspaceId.returnToWorkspaces" />
        </Button>
      </div>
    );
  }

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(workspaceId);
      router.push('/workspaces');
    } catch (err: any) {
      notify.error(err.message || 'Failed to delete workspace');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <span
            className="h-6 w-6 rounded-full shadow-xs"
            style={{ backgroundColor: workspace.color || '#6366f1' }}
          />
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {workspace.name}
            </h1>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>slug: {workspace.slug}</span>
              <span>•</span>
              <span><T k="ui.workspacesWorkspaceId.timezone" />{' '}{workspace.settings?.timezone || 'UTC'}</span>
            </div>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => router.push(`/workspaces/${workspaceId}/settings`)}
        >
          <T k="ui.workspacesWorkspaceId.workspaceSettings" />
        </Button>
      </div>

      {/* Grid: Connected Accounts & Members */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            <T k="ui.workspacesWorkspaceId.connectedSocialAccounts" />{connections.length})
          </h2>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push('/workspaces')}
            className="text-xs"
          >
            <T k="ui.inbox.manageChannels" />
          </Button>
        </div>

        {connections.length === 0 ? (
          <EmptyState
            title={t('ui.workspacesWorkspaceId.noConnectedSocialAccounts')}
            description="Attach brand accounts to this workspace to schedule and publish."
          />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {connections.map((c) => (
              <ConnectedAccountCard key={c.account._id} account={c.account} />
            ))}
          </div>
        )}
      </div>

      {/* Workspace Members */}
      <div className="space-y-4">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          <T k="ui.workspacesWorkspaceId.workspaceMembers" />{members.length})
        </h2>

        {loadingMembers ? (
          <div className="flex h-32 items-center justify-center">
            <Spinner size="md" color="primary" />
          </div>
        ) : members.length === 0 ? (
          <p className="text-xs text-slate-400"><T k="ui.workspacesWorkspaceId.noMembersAssignedDirectlyTo" /></p>
        ) : (
          <div className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
            {members.map((m: any) => (
              <div key={m._id} className="flex items-center justify-between p-4 text-xs">
                <span className="font-semibold text-slate-900 dark:text-white">
                  <T k="ui.workspacesWorkspaceId.userId" />{' '}{m.userId}
                </span>
                <Badge variant="outline" size="sm" className="capitalize">
                  {m.workspaceRole}
                </Badge>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Danger Zone */}
      <DangerZone
        title={t('ui.workspacesWorkspaceId.deleteWorkspace')}
        description={`Permanently delete "${workspace.name}" and all internal workspace configurations. This will not delete historical analytics.`}
        actionLabel="Delete Workspace"
        confirmTextRequired={workspace.name}
        onConfirm={handleDelete}
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
