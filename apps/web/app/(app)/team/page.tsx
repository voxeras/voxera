'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import Link from 'next/link';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { useOrganizationMembers } from '../../../lib/query/hooks/use-organizations';
import { MemberTable, type MemberRecord } from '../../../components/team/member-table';
import { MemberDetailDrawer } from '../../../components/team/member-detail-drawer';
import { InviteMemberModal } from '../../../components/team/invite-member-modal';
import { Button, Spinner } from '@voxera/ui';
import { usePlanRoom } from '../../../lib/billing/plan-room';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function TeamPage() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  const { data: members = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useOrganizationMembers(orgId);

  const [selectedMember, setSelectedMember] = React.useState<MemberRecord | null>(null);
  const [isInviteModalOpen, setIsInviteModalOpen] = React.useState(false);
  const { full } = usePlanRoom();

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.team" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.team.manageOrganizationMembersWorkspaceAccess" />
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/team/invitations">
            <Button variant="outline" size="sm">
              <T k="ui.teamInvitations.pendingInvitations" />
            </Button>
          </Link>
          <Button
            variant="default"
            size="sm"
            onClick={() => setIsInviteModalOpen(true)}
            disabled={full.members}
            title={full.members ? 'Your plan is at its member limit. Upgrade to invite someone.' : undefined}
            className="font-semibold shadow-xs"
          >
            + Invite Member
          </Button>
        </div>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="your team" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
        <MemberTable
          members={members as any[]}
          canManage={true}
          onSelectMember={(m) => setSelectedMember(m)}
        />
      )}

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
    </div>
  );
}
