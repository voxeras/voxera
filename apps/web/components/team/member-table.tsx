'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Avatar, Badge, Button, Select, SearchInput, EmptyState } from '@voxera/ui';
import type { OrgRole } from '@voxera/types';
import { fmt } from '../../lib/i18n/format';

export interface MemberRecord {
  id: string;
  userId: string;
  email: string;
  firstName: string;
  lastName: string;
  avatar?: string | null;
  orgRole: OrgRole;
  status: 'active' | 'invited' | 'suspended';
  joinedAt?: string | Date | null;
}

export interface MemberTableProps {
  members: MemberRecord[];
  onSelectMember?: (member: MemberRecord) => void;
  canManage?: boolean;
}

export function MemberTable({
  members,
  onSelectMember,
  canManage = false,
}: MemberTableProps) {
  const { t } = useI18n();
  const [search, setSearch] = React.useState('');
  const [roleFilter, setRoleFilter] = React.useState('all');
  const [statusFilter, setStatusFilter] = React.useState('all');

  const filteredMembers = React.useMemo(() => {
    return members.filter((m) => {
      const fullName = `${m.firstName} ${m.lastName}`.toLowerCase();
      const email = m.email.toLowerCase();
      const q = search.toLowerCase();

      const matchesSearch = !q || fullName.includes(q) || email.includes(q);
      const matchesRole = roleFilter === 'all' || m.orgRole === roleFilter;
      const matchesStatus = statusFilter === 'all' || m.status === statusFilter;

      return matchesSearch && matchesRole && matchesStatus;
    });
  }, [members, search, roleFilter, statusFilter]);

  return (
    <div className="space-y-4">
      {/* Filter and Search Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <SearchInput
          placeholder={t('ui.teamMemberTable.searchTeamMembersByName')}
          value={search}
          onChange={(val) => setSearch(val)}
          onClear={() => setSearch('')}
          className="max-w-xs"
        />

        <div className="flex items-center gap-2">
          <Select
            value={roleFilter}
            onChange={(e: any) => setRoleFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Roles' },
              { value: 'owner', label: 'Owner' },
              { value: 'admin', label: 'Admin' },
              { value: 'member', label: 'Member' },
            ]}
            className="w-32"
          />

          <Select
            value={statusFilter}
            onChange={(e: any) => setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'active', label: 'Active' },
              { value: 'invited', label: 'Invited' },
              { value: 'suspended', label: 'Suspended' },
            ]}
            className="w-32"
          />
        </div>
      </div>

      {/* Member Table */}
      {filteredMembers.length === 0 ? (
        <EmptyState
          title={t('ui.teamMemberTable.noTeamMembersFound')}
          description="Adjust your search filters or invite new team members to collaborate."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
                <tr>
                  <th className="px-4 py-3"><T k="ui.teamMemberTable.member" /></th>
                  <th className="px-4 py-3"><T k="ui.inviteMemberModal.organizationRole" /></th>
                  <th className="px-4 py-3"><T k="int.status" /></th>
                  <th className="px-4 py-3"><T k="ui.teamMemberTable.joinedDate" /></th>
                  <th className="px-4 py-3 text-right"><T k="cmd.actions" /></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredMembers.map((m) => {
                  const fullName = `${m.firstName} ${m.lastName}`.trim() || 'Anonymous User';
                  const joinedDate = m.joinedAt
                    ? fmt.date(m.joinedAt)
                    : 'Pending';

                  return (
                    <tr
                      key={m.id || m.userId}
                      className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <Avatar
                            name={fullName}
                            src={m.avatar || undefined}
                            size="sm"
                          />
                          <div className="flex flex-col">
                            <span className="font-semibold text-slate-900 dark:text-white">
                              {fullName}
                            </span>
                            <span className="text-[11px] text-slate-400">{m.email}</span>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            m.orgRole === 'owner'
                              ? 'primary'
                              : m.orgRole === 'admin'
                              ? 'default'
                              : 'outline'
                          }
                          size="sm"
                          className="capitalize"
                        >
                          {m.orgRole}
                        </Badge>
                      </td>

                      <td className="px-4 py-3">
                        <Badge
                          variant={
                            m.status === 'active'
                              ? 'success'
                              : m.status === 'invited'
                              ? 'warning'
                              : 'error'
                          }
                          size="sm"
                          className="capitalize"
                        >
                          {m.status}
                        </Badge>
                      </td>

                      <td className="px-4 py-3 text-slate-400">{joinedDate}</td>

                      <td className="px-4 py-3 text-right">
                        {onSelectMember && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => onSelectMember(m)}
                            className="text-xs"
                          >
                            {canManage ? 'Manage Access' : 'View'}
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
