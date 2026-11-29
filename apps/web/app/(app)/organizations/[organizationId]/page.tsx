'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  useOrganization,
  useOrganizationMembers,
  useOrganizationInvitations,
  useDeleteOrganization,
  useLeaveOrganization,
} from '../../../../lib/query/hooks/use-organizations';
import { useWorkspaces } from '../../../../lib/query/hooks/use-workspaces';
import { MemberTable, type MemberRecord } from '../../../../components/team/member-table';
import { MemberDetailDrawer } from '../../../../components/team/member-detail-drawer';
import { InviteMemberModal } from '../../../../components/team/invite-member-modal';
import { InvitationTable } from '../../../../components/team/invitation-table';
import { WorkspaceCard } from '../../../../components/workspaces/workspace-card';
import { CreateWorkspaceModal } from '../../../../components/workspaces/create-workspace-modal';
import { RolePermissionMatrix } from '../../../../components/team/role-permission-matrix';
import { TransferOwnershipModal } from '../../../../components/organizations/transfer-ownership-modal';
import { DangerZone } from '../../../../components/settings/danger-zone';
import { Avatar, Tabs, Button, Spinner } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { ApiClientError } from '@/lib/api/errors';
import { notify } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function OrganizationDetailPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const orgId = params.organizationId as string;

  const { data: organization, isLoading: loadingOrg, isError: loadFailed, error: loadError, refetch: retryLoad } = useOrganization(orgId);
  const { data: members = EMPTY_LIST, isLoading: loadingMembers } = useOrganizationMembers(orgId);
  const { data: workspaces = EMPTY_LIST } = useWorkspaces(orgId);
  const { data: invitations = EMPTY_LIST } = useOrganizationInvitations(orgId);

  const deleteOrgMutation = useDeleteOrganization();
  const leaveOrgMutation = useLeaveOrganization();

  const [activeTab, setActiveTab] = React.useState('members');
  const [selectedMember, setSelectedMember] = React.useState<MemberRecord | null>(null);
  const [isInviteModalOpen, setIsInviteModalOpen] = React.useState(false);
  const [isCreateWsModalOpen, setIsCreateWsModalOpen] = React.useState(false);
  const [isTransferModalOpen, setIsTransferModalOpen] = React.useState(false);

  if (loadingOrg) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  // A failed request is not the same as "doesn't exist": only a 404 should say Not Found.
  if (loadFailed && !(loadError instanceof ApiClientError && loadError.statusCode === 404)) {
    return <QueryErrorState error={loadError} what="this organization" onRetry={() => retryLoad()} />;
  }

  if (!organization) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.organizationsOrganizationId.organizationNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/organizations')}>
          <T k="ui.organizationsOrganizationId.returnToOrganizations" />
        </Button>
      </div>
    );
  }

  const tabs = [
    { id: 'members', label: `Team Members (${members.length})` },
    { id: 'workspaces', label: `Workspaces (${workspaces.length})` },
    { id: 'invitations', label: `Invitations (${invitations.length})` },
    { id: 'permissions', label: 'Roles & Permissions' },
    { id: 'danger', label: 'Danger Zone' },
  ];

  const handleDeleteOrg = async () => {
    try {
      await deleteOrgMutation.mutateAsync(orgId);
      router.push('/organizations');
    } catch (err: any) {
      notify.error(err.message || 'Failed to delete organization');
    }
  };

  const handleLeaveOrg = async () => {
    try {
      await leaveOrgMutation.mutateAsync(orgId);
      router.push('/organizations');
    } catch (err: any) {
      notify.error(err.message || 'Failed to leave organization');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <Avatar name={organization.name} src={organization.logo || undefined} size="lg" />
          <div className="space-y-1">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {organization.name}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
              <span><T k="ui.organizationsOrganizationId.slug" />{' '}{organization.slug}</span>
              <span>•</span>
              <span><T k="ui.organizationsOrganizationId.industry" />{' '}{organization.industry || 'General'}</span>
              <span>•</span>
              <span><T k="ui.organizationsOrganizationId.created" />{' '}{fmt.date(organization.createdAt)}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/organizations/${orgId}/settings`)}
          >
            <T k="ui.organizationsOrganizationId.orgSettings" />
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} variant="pills" />
      </div>

      {/* Tab Panels */}
      {activeTab === 'members' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="default"
              size="sm"
              onClick={() => setIsInviteModalOpen(true)}
              className="font-semibold"
            >
              + Invite Team Member
            </Button>
          </div>

          {loadingMembers ? (
            <div className="flex h-40 items-center justify-center">
              <Spinner size="md" color="primary" />
            </div>
          ) : (
            <MemberTable
              members={members as any[]}
              canManage={true}
              onSelectMember={(m) => setSelectedMember(m)}
            />
          )}
        </div>
      )}

      {activeTab === 'workspaces' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="default"
              size="sm"
              onClick={() => setIsCreateWsModalOpen(true)}
              className="font-semibold"
            >
              + Create Workspace
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {workspaces.map((ws: any) => (
              <WorkspaceCard key={ws._id || ws.id} workspace={ws} />
            ))}
          </div>
        </div>
      )}

      {activeTab === 'invitations' && (
        <div className="space-y-4">
          <div className="flex justify-end">
            <Button
              variant="default"
              size="sm"
              onClick={() => setIsInviteModalOpen(true)}
              className="font-semibold"
            >
              + Invite Team Member
            </Button>
          </div>

          <InvitationTable
            orgId={orgId}
            invitations={invitations as any[]}
            canManage={true}
          />
        </div>
      )}

      {activeTab === 'permissions' && <RolePermissionMatrix />}

      {activeTab === 'danger' && (
        <div className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                  <T k="ui.organizationsOrganizationId.transferOrganizationOwnership" />
                </h4>
                <p className="text-xs text-slate-500 mt-1">
                  <T k="ui.organizationsOrganizationId.transferFullOrganizationOwnershipAnd" />
                </p>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsTransferModalOpen(true)}
              >
                <T k="ui.organizationsOrganizationId.transferOwnership" />
              </Button>
            </div>
          </div>

          <DangerZone
            title={t('ui.organizationsOrganizationId.leaveOrganization')}
            description="Remove your own membership and access to all workspaces within this organization."
            actionLabel="Leave Organization"
            onConfirm={handleLeaveOrg}
            isLoading={leaveOrgMutation.isPending}
          />

          <DangerZone
            title={t('ui.organizationsOrganizationId.deleteOrganization')}
            description={`Permanently delete "${organization.name}", all workspaces, social connections, publications, and scheduled posts. This action cannot be undone.`}
            actionLabel="Delete Organization"
            confirmTextRequired={organization.name}
            onConfirm={handleDeleteOrg}
            isLoading={deleteOrgMutation.isPending}
          />
        </div>
      )}

      {/* Modals & Drawers */}
      {selectedMember && (
        <MemberDetailDrawer
          isOpen={Boolean(selectedMember)}
          onClose={() => setSelectedMember(null)}
          orgId={orgId}
          member={selectedMember}
          canManage={true}
        />
      )}

      {isInviteModalOpen && (
        <InviteMemberModal
          isOpen={isInviteModalOpen}
          onClose={() => setIsInviteModalOpen(false)}
          orgId={orgId}
        />
      )}

      {isCreateWsModalOpen && (
        <CreateWorkspaceModal
          isOpen={isCreateWsModalOpen}
          onClose={() => setIsCreateWsModalOpen(false)}
        />
      )}

      {isTransferModalOpen && (
        <TransferOwnershipModal
          isOpen={isTransferModalOpen}
          onClose={() => setIsTransferModalOpen(false)}
          orgId={orgId}
          orgName={organization.name}
          currentOwnerId={organization.ownerId}
        />
      )}
    </div>
  );
}
