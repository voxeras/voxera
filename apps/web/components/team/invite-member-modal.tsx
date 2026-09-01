'use client';

import * as React from 'react';
import { Dialog, Input, Select, Button } from '@voxera/ui';
import { useInviteMember } from '../../lib/query/hooks/use-organizations';
import type { OrgRole } from '@voxera/types';

export interface InviteMemberModalProps {
  isOpen: boolean;
  onClose: () => void;
  orgId: string;
  onSuccess?: () => void;
}

export function InviteMemberModal({
  isOpen,
  onClose,
  orgId,
  onSuccess,
}: InviteMemberModalProps) {
  const [email, setEmail] = React.useState('');
  const [role, setRole] = React.useState<OrgRole>('member');
  const [error, setError] = React.useState<string | null>(null);

  const inviteMutation = useInviteMember();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Email address is required');
      return;
    }

    setError(null);
    try {
      await inviteMutation.mutateAsync({
        orgId,
        data: {
          email: email.trim().toLowerCase(),
          role,
        },
      });
      onSuccess?.();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Failed to send invitation');
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title="Invite Team Member"
      description="Send an email invitation with access to this organization."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <Input
          label="Email Address"
          type="email"
          placeholder="colleague@company.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />

        <Select
          label="Organization Role"
          value={role}
          onChange={(e: any) => setRole(e.target.value as OrgRole)}
          options={[
            { value: 'member', label: 'Member (Access only to assigned workspaces)' },
            { value: 'admin', label: 'Admin (Full access to all workspaces and settings)' },
          ]}
        />

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="outline" size="sm" type="button" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="default"
            size="sm"
            type="submit"
            isLoading={inviteMutation.isPending}
          >
            Send Invitation
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
