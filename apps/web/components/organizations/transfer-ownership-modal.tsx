'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Dialog, Select, Button } from '@voxera/ui';
import { useTransferOwnership, useOrganizationMembers } from '../../lib/query/hooks/use-organizations';
import { EMPTY_LIST } from '@/lib/query/empty';

export interface TransferOwnershipModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  orgName: string;
  currentOwnerId?: string;
  onSuccess?: () => void;
}

export function TransferOwnershipModal({
  isOpen,
  onClose,
  orgId,
  orgName,
  currentOwnerId,
  onSuccess,
}: TransferOwnershipModalProps) {
  const { t } = useI18n();
  const { data: members = EMPTY_LIST } = useOrganizationMembers(orgId);
  const transferMutation = useTransferOwnership();

  const eligibleMembers = React.useMemo(() => {
    return members.filter((m: any) => m.userId !== currentOwnerId && m.status === 'active');
  }, [members, currentOwnerId]);

  const [selectedUserId, setSelectedUserId] = React.useState('');
  const [confirmed, setConfirmed] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (eligibleMembers.length > 0 && !selectedUserId) {
      setSelectedUserId(eligibleMembers[0].userId);
    }
  }, [eligibleMembers, selectedUserId]);

  const handleTransfer = async () => {
    if (!selectedUserId || !confirmed) return;
    setError(null);

    try {
      await transferMutation.mutateAsync({
        orgId,
        newOwnerId: selectedUserId,
      });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to transfer ownership');
    }
  };

  const memberOptions = eligibleMembers.map((m: any) => ({
    value: m.userId,
    label: `${m.firstName} ${m.lastName} (${m.email}) - ${m.orgRole}`,
  }));

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.organizationsOrganizationId.transferOrganizationOwnership')}
      description={`Transferring ownership of "${orgName}" will grant full ownership privileges to another active member.`}
      maxWidth="md"
    >
      <div className="space-y-4 pt-2">
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-300">
          <span className="font-bold"><T k="ui.transferOwnershipModal.caution" /></span>{' '}<T k="ui.transferOwnershipModal.asTheCurrentOwnerTransferring" />
        </div>

        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        {eligibleMembers.length === 0 ? (
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.transferOwnershipModal.noOtherEligibleActiveMembers" />
          </p>
        ) : (
          <div className="space-y-3">
            <Select
              label={t('ui.transferOwnershipModal.selectNewOrganizationOwner')}
              value={selectedUserId}
              onChange={(e: any) => setSelectedUserId(e.target.value)}
              options={memberOptions}
            />

            <label className="flex items-start gap-2.5 pt-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(e) => setConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
              />
              <span>
                <T k="ui.transferOwnershipModal.iUnderstandThatIAm" />{' '}<strong>{orgName}</strong>{' '}<T k="ui.transferOwnershipModal.andThisActionCannotBe" />
              </span>
            </label>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="outline" size="sm" onClick={onClose}>
            <T k="feedback.cancel" />
          </Button>
          <Button
            variant="danger"
            size="sm"
            disabled={!confirmed || !selectedUserId || eligibleMembers.length === 0}
            isLoading={transferMutation.isPending}
            onClick={handleTransfer}
          >
            <T k="ui.organizationsOrganizationId.transferOwnership" />
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
