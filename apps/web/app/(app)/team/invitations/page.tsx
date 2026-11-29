'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useTenantStore } from '../../../../lib/tenant/tenant-store';
import { useOrganizationInvitations } from '../../../../lib/query/hooks/use-organizations';
import { InvitationTable } from '../../../../components/team/invitation-table';
import { InviteMemberModal } from '../../../../components/team/invite-member-modal';
import { Button, Spinner } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';

export default function TeamInvitationsPage() {
  const router = useRouter();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  const { data: invitations = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useOrganizationInvitations(orgId);
  const [isInviteModalOpen, setIsInviteModalOpen] = React.useState(false);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push('/team')}>
            ← Back to Team
          </Button>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              <T k="ui.teamInvitations.pendingInvitations" />
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
              <T k="ui.teamInvitations.manageSentInvitationsResendExpired" />
            </p>
          </div>
        </div>

        <Button
          variant="default"
          size="sm"
          onClick={() => setIsInviteModalOpen(true)}
          className="font-semibold shadow-xs"
        >
          + Invite Member
        </Button>
      </div>

      {loadFailed ? (
        <QueryErrorState error={loadError} what="pending invitations" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : (
        <InvitationTable
          orgId={orgId}
          invitations={invitations as any[]}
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
