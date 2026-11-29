'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Badge, Button } from '@voxera/ui';
import type { SessionInfo } from '@voxera/types';
import { fmt } from '../../lib/i18n/format';

export interface SessionCardProps {
  session: SessionInfo;
  isCurrent?: boolean;
  onRevoke?: (sessionId: string) => void;
  isLoading?: boolean;
}

export function SessionCard({
  session,
  isCurrent = false,
  onRevoke,
  isLoading = false,
}: SessionCardProps) {
  const deviceType = session.deviceInfo?.device || 'Desktop Device';
  const os = session.deviceInfo?.os || 'Unknown OS';
  const browser = session.deviceInfo?.browser || 'Unknown Browser';

  return (
    <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center">
      <div className="flex items-start gap-3.5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
          </svg>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h4 className="text-xs font-bold text-slate-900 dark:text-white">
              {browser} on {os} ({deviceType})
            </h4>
            {isCurrent && (
              <Badge variant="success" size="sm">
                <T k="ui.securitySessionCard.thisDevice" />
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-400">
            <span><T k="ui.securitySessionCard.ip" />{' '}{session.ipAddress || '127.0.0.1'}</span>
            <span>•</span>
            <span><T k="ui.organizationsOrganizationId.created" />{' '}{fmt.date(session.createdAt)}</span>
            <span>•</span>
            <span><T k="ui.securitySessionCard.lastActive" />{' '}{fmt.time(session.lastUsedAt || session.createdAt)}</span>
          </div>
        </div>
      </div>

      <div>
        {onRevoke && (
          <Button
            variant="outline"
            size="sm"
            isLoading={isLoading}
            onClick={() => onRevoke(session.id)}
            className="text-xs text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
          >
            {isCurrent ? 'Log Out This Session' : 'Revoke Session'}
          </Button>
        )}
      </div>
    </div>
  );
}
