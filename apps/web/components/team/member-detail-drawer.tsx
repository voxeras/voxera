'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Drawer, Avatar, Badge, Select, Button } from '@voxera/ui';
import { useUpdateOrganizationMember, useRemoveOrganizationMember } from '../../lib/query/hooks/use-organizations';
import { useWorkspaces, useAddWorkspaceMember } from '../../lib/query/hooks/use-workspaces';
import type { MemberRecord } from './member-table';
import type { OrgRole, WorkspaceRole } from '@voxera/types';
import { EMPTY_LIST } from '@/lib/query/empty';
import { confirmAction, notify } from '@/lib/feedback/notify';
import { fmt } from '../../lib/i18n/format';

export interface MemberDetailDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  member: MemberRecord | null;
  canManage?: boolean;
}

export function MemberDetailDrawer({
  isOpen,
  onClose,
  orgId,
  member,
  canManage = false,
}: MemberDetailDrawerProps) {
  const { t } = useI18n();
  const updateOrgRoleMutation = useUpdateOrganizationMember();
  const removeMemberMutation = useRemoveOrganizationMember();

  const { data: workspaces = EMPTY_LIST } = useWorkspaces(orgId);
  const addWorkspaceMemberMutation = useAddWorkspaceMember();

  const [selectedRole, setSelectedRole] = React.useState<OrgRole>('member');
  const [selectedWorkspaceId, setSelectedWorkspaceId] = React.useState('');
  const [selectedWsRole, setSelectedWsRole] = React.useState<WorkspaceRole>('editor');

  React.useEffect(() => {
    if (member) {
      setSelectedRole(member.orgRole);
    }
  }, [member]);

  if (!member) return null;

  const fullName = `${member.firstName} ${member.lastName}`.trim() || 'Team Member';

  const handleRoleChange = async (newRole: OrgRole) => {
    setSelectedRole(newRole);
    try {
      await updateOrgRoleMutation.mutateAsync({
        orgId,
        memberId: member.id,
        orgRole: newRole,
      });
    } catch (err: any) {
      notify.error(err.message || 'Failed to update member role');
    }
  };

  const handleRemoveMember = async () => {
    if (
      (await confirmAction(
        `Are you sure you want to remove ${fullName} (${member.email}) from this organization? This will revoke all workspace access.`
      ))
    ) {
      try {
        await removeMemberMutation.mutateAsync({
          orgId,
          memberId: member.id,
        });
        onClose();
      } catch (err: any) {
        notify.error(err.message || 'Failed to remove member');
      }
    }
  };

  const handleAssignWorkspace = async () => {
    if (!selectedWorkspaceId) return;
    try {
      await addWorkspaceMemberMutation.mutateAsync({
        workspaceId: selectedWorkspaceId,
        userId: member.userId,
        workspaceRole: selectedWsRole,
      });
      setSelectedWorkspaceId('');
    } catch (err: any) {
      notify.error(err.message || 'Failed to assign workspace access');
    }
  };

  return (
    <Drawer
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.memberDetailDrawer.memberProfileAccess')}
      size="md"
    >
      <div className="space-y-6 p-5">
        {/* User Identity Banner */}
        <div className="flex items-center gap-3.5 rounded-2xl bg-slate-50 p-4 dark:bg-slate-950/40">
          <Avatar name={fullName} src={member.avatar || undefined} size="lg" />
          <div className="flex flex-col min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-900 dark:text-white">
              {fullName}
            </h3>
            <span className="truncate text-xs text-slate-400">{member.email}</span>
            <div className="mt-1 flex items-center gap-2">
              <Badge variant={member.status === 'active' ? 'success' : 'warning'} size="sm">
                {member.status}
              </Badge>
              <span className="text-[11px] text-slate-400">
                <T k="ui.memberDetailDrawer.joined" />{' '}{member.joinedAt ? fmt.date(member.joinedAt) : 'Pending'}
              </span>
            </div>
          </div>
        </div>

        {/* Organization Role Management */}
        <div className="space-y-2">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
            <T k="ui.inviteMemberModal.organizationRole" />
          </label>

          {canManage && member.orgRole !== 'owner' ? (
            <Select
              value={selectedRole}
              onChange={(e: any) => handleRoleChange(e.target.value as OrgRole)}
              options={[
                { value: 'admin', label: 'Admin (Full access to all workspaces & settings)' },
                { value: 'member', label: 'Member (Access only to assigned workspaces)' },
              ]}
            />
          ) : (
            <div className="rounded-xl border border-slate-200 bg-white p-3 text-xs font-semibold capitalize dark:border-slate-800 dark:bg-slate-900">
              {member.orgRole}
            </div>
          )}
        </div>

        {/* Workspace Access Management */}
        <div className="space-y-3">
          <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
            <T k="ui.memberDetailDrawer.workspacePermissions" />
          </label>

          {canManage && (
            <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                <T k="ui.memberDetailDrawer.assignToWorkspace" />
              </span>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  value={selectedWorkspaceId}
                  onChange={(e: any) => setSelectedWorkspaceId(e.target.value)}
                  options={[
                    { value: '', label: 'Select Workspace...' },
                    ...workspaces.map((w: any) => ({
                      value: w._id || w.id,
                      label: w.name,
                    })),
                  ]}
                />
                <Select
                  value={selectedWsRole}
                  onChange={(e: any) => setSelectedWsRole(e.target.value as WorkspaceRole)}
                  options={[
                    { value: 'manager', label: 'Manager' },
                    { value: 'editor', label: 'Editor' },
                    { value: 'contributor', label: 'Contributor' },
                    { value: 'analyst', label: 'Analyst' },
                    { value: 'viewer', label: 'Viewer' },
                  ]}
                />
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full text-xs"
                disabled={!selectedWorkspaceId}
                isLoading={addWorkspaceMemberMutation.isPending}
                onClick={handleAssignWorkspace}
              >
                + Grant Workspace Access
              </Button>
            </div>
          )}
        </div>

        {/* Danger Zone: Remove Member */}
        {canManage && member.orgRole !== 'owner' && (
          <div className="space-y-2 border-t border-slate-100 pt-5 dark:border-slate-800">
            <span className="text-xs font-bold uppercase tracking-wider text-rose-600">
              <T k="ui.memberDetailDrawer.dangerZone" />
            </span>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              <T k="ui.memberDetailDrawer.removingThisUserWillPermanently" />
            </p>
            <Button
              variant="danger"
              size="sm"
              className="w-full text-xs"
              isLoading={removeMemberMutation.isPending}
              onClick={handleRemoveMember}
            >
              <T k="ui.memberDetailDrawer.removeMemberFromOrganization" />
            </Button>
          </div>
        )}
      </div>
    </Drawer>
  );
}
