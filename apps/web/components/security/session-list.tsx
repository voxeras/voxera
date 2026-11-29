'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useSessions, useRevokeSession, useRevokeAllSessions } from '../../lib/query/hooks/use-sessions';
import { SessionCard } from './session-card';
import { Button, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { confirmAction, notify } from '@/lib/feedback/notify';

export function SessionList() {
  const { t } = useI18n();
  const { data: sessions = EMPTY_LIST, isLoading } = useSessions();
  const revokeMutation = useRevokeSession();
  const revokeAllMutation = useRevokeAllSessions();

  const handleRevoke = async (sessionId: string) => {
    if ((await confirmAction('Revoke this session? The device will be immediately logged out.'))) {
      try {
        await revokeMutation.mutateAsync(sessionId);
      } catch (err: any) {
        notify.error(err.message || 'Failed to revoke session');
      }
    }
  };

  const handleRevokeAll = async () => {
    if (
      (await confirmAction(
        'Revoke ALL active sessions? This will log out all devices including your current session and require you to sign in again.'
      ))
    ) {
      try {
        await revokeAllMutation.mutateAsync();
      } catch (err: any) {
        notify.error(err.message || 'Failed to revoke sessions');
      }
    }
  };

  if (isLoading) {
    return (
      <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (sessions.length === 0) {
    return (
      <EmptyState
        title={t('ui.securitySessionList.noActiveSessionsFound')}
        description="Your active authentication sessions will appear here."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
          Active Devices & Sessions ({sessions.length})
        </span>

        {sessions.length > 1 && (
          <Button
            variant="danger"
            size="sm"
            isLoading={revokeAllMutation.isPending}
            onClick={handleRevokeAll}
            className="text-xs font-semibold"
          >
            <T k="ui.securitySessionList.revokeAllSessions" />
          </Button>
        )}
      </div>

      <div className="space-y-3">
        {sessions.map((session, idx) => (
          <SessionCard
            key={session.id}
            session={session}
            isCurrent={idx === 0}
            onRevoke={handleRevoke}
            isLoading={revokeMutation.isPending}
          />
        ))}
      </div>
    </div>
  );
}
