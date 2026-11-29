'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Badge, Button, EmptyState } from '@voxera/ui';
import { useResendInvitation, useRevokeInvitation } from '../../lib/query/hooks/use-organizations';
import { confirmAction, notify } from '@/lib/feedback/notify';
import { fmt } from '../../lib/i18n/format';

export interface InvitationRecord {
  _id: string;
  email: string;
  orgRole: string;
  status: string;
  expiresAt: string | Date;
  createdAt?: string | Date;
}

export interface InvitationTableProps {
  orgId: string;
  invitations: InvitationRecord[];
  canManage?: boolean;
}

export function InvitationTable({
  orgId,
  invitations,
  canManage = false,
}: InvitationTableProps) {
  const { t } = useI18n();
  const resendMutation = useResendInvitation();
  const revokeMutation = useRevokeInvitation();

  const handleResend = async (id: string) => {
    try {
      await resendMutation.mutateAsync({ orgId, invitationId: id });
      notify.success('Invitation resent successfully');
    } catch (err: any) {
      notify.error(err.message || 'Failed to resend invitation');
    }
  };

  const handleRevoke = async (id: string) => {
    if ((await confirmAction('Revoke this invitation? The recipient will no longer be able to use the join link.'))) {
      try {
        await revokeMutation.mutateAsync({ orgId, invitationId: id });
      } catch (err: any) {
        notify.error(err.message || 'Failed to revoke invitation');
      }
    }
  };

  if (invitations.length === 0) {
    return (
      <EmptyState
        title={t('ui.teamInvitationTable.noPendingInvitations')}
        description="Invite colleagues and collaborators to join your organization."
      />
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
          <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
            <tr>
              <th className="px-4 py-3"><T k="ui.teamInvitationTable.invitedEmail" /></th>
              <th className="px-4 py-3"><T k="ui.teamInvitationTable.assignedRole" /></th>
              <th className="px-4 py-3"><T k="int.status" /></th>
              <th className="px-4 py-3"><T k="ui.teamInvitationTable.expiresAt" /></th>
              <th className="px-4 py-3 text-right"><T k="cmd.actions" /></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {invitations.map((inv) => {
              const isExpired = new Date(inv.expiresAt).getTime() < Date.now();

              return (
                <tr
                  key={inv._id}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40"
                >
                  <td className="px-4 py-3 font-semibold text-slate-900 dark:text-white">
                    {inv.email}
                  </td>

                  <td className="px-4 py-3">
                    <Badge variant="outline" size="sm" className="capitalize">
                      {inv.orgRole}
                    </Badge>
                  </td>

                  <td className="px-4 py-3">
                    <Badge
                      variant={isExpired ? 'error' : inv.status === 'pending' ? 'warning' : 'default'}
                      size="sm"
                      className="capitalize"
                    >
                      {isExpired ? 'Expired' : inv.status}
                    </Badge>
                  </td>

                  <td className="px-4 py-3 text-slate-400">
                    {fmt.date(inv.expiresAt)}
                  </td>

                  <td className="px-4 py-3 text-right">
                    {canManage && (
                      <div className="flex items-center justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleResend(inv._id)}
                          isLoading={resendMutation.isPending}
                          className="text-xs"
                        >
                          <T k="ui.teamInvitationTable.resend" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleRevoke(inv._id)}
                          isLoading={revokeMutation.isPending}
                          className="text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <T k="ui.settingsDeveloper.revoke" />
                        </Button>
                      </div>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
