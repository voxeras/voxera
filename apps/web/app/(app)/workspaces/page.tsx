'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useWorkspaces } from '../../../lib/query/hooks/use-workspaces';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { WorkspaceCard } from '../../../components/workspaces/workspace-card';
import { CreateWorkspaceModal } from '../../../components/workspaces/create-workspace-modal';
import { Button, Spinner, EmptyState } from '@voxera/ui';
import { usePlanRoom } from '../../../lib/billing/plan-room';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function WorkspacesPage() {
  const { t } = useI18n();
  const { data: workspaces = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useWorkspaces();
  const { activeWorkspace, setActiveWorkspace } = useTenantStore();
  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);
  const { full } = usePlanRoom();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.workspaces" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.workspaces.workspacesOrganizeCampaignsChannelsAnd" />
          </p>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={() => setIsCreateModalOpen(true)}
          disabled={full.workspaces}
          title={full.workspaces ? 'Your plan is at its workspace limit. Upgrade to add another.' : undefined}
          className="font-semibold shadow-xs"
        >
          + New Workspace
        </Button>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your workspaces" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : workspaces.length === 0 ? (
        <EmptyState
          title={t('ui.workspaces.noWorkspacesFound')}
          description={
            full.workspaces
              ? 'Your plan is at its workspace limit. Upgrade to add another.'
              : 'Create your first workspace to organize publishing and collaboration.'
          }
          action={
            full.workspaces
              ? undefined
              : {
                  label: 'Create Workspace',
                  onClick: () => setIsCreateModalOpen(true),
                }
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {workspaces.map((ws: any) => (
            <WorkspaceCard
              key={ws._id || ws.id}
              workspace={ws}
              isActive={activeWorkspace?._id === (ws._id || ws.id)}
              onSelect={() => setActiveWorkspace(ws)}
            />
          ))}
        </div>
      )}

      {isCreateModalOpen && (
        <CreateWorkspaceModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
        />
      )}
    </div>
  );
}
