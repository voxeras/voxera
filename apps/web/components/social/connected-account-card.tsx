'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { ProviderBadge, SocialAccountAvatar, Button, Badge } from '@voxera/ui';
import type { SocialProviderAccount } from '@voxera/types';

export interface ConnectedAccountCardProps {
  account: SocialProviderAccount;
  onDisconnect?: (accountId: string) => void;
  onManageWorkspaces?: (account: SocialProviderAccount) => void;
}

export function ConnectedAccountCard({
  account,
  onDisconnect,
  onManageWorkspaces,
}: ConnectedAccountCardProps) {
  const [isConfirmingDisconnect, setIsConfirmingDisconnect] = React.useState(false);

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition hover:-translate-y-0.5 hover:border-indigo-200 hover:shadow-card dark:border-slate-800 dark:bg-slate-900">
      <div className="space-y-4">
        {/* Header with Avatar and Provider */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <SocialAccountAvatar
              provider={account.provider}
              name={account.displayName || account.username}
              avatarUrl={account.profilePictureUrl}
              size="md"
            />
            <div className="flex flex-col">
              <span className="max-w-[160px] truncate text-sm font-semibold text-slate-900 dark:text-white">
                {account.displayName || account.username}
              </span>
              <span className="text-[11px] text-slate-400">
                @{account.username || account.providerAccountId}
              </span>
            </div>
          </div>
          <ProviderBadge provider={account.provider} />
        </div>

        {/* Status and metadata */}
        <div className="flex items-center justify-between rounded-xl bg-slate-50 p-2.5 dark:bg-slate-950/40">
          <span className="text-[11px] font-medium text-slate-500"><T k="ui.connectedAccountCard.connectionStatus" /></span>
          <Badge variant={account.status === 'active' ? 'success' : 'warning'} size="sm">
            {account.status}
          </Badge>
        </div>
      </div>

      {/* Action Footer */}
      <div className="mt-5 flex gap-2 border-t border-slate-100 pt-3 dark:border-slate-800">
        {isConfirmingDisconnect ? (
          <div className="flex w-full items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-error-600"><T k="ui.connectedAccountCard.disconnect" /></span>
            <div className="flex gap-1.5">
              <Button
                variant="ghost"
                size="sm"
                className="text-[11px]"
                onClick={() => setIsConfirmingDisconnect(false)}
              >
                <T k="feedback.cancel" />
              </Button>
              <Button
                variant="danger"
                size="sm"
                className="text-[11px]"
                onClick={() => {
                  onDisconnect?.(account._id);
                  setIsConfirmingDisconnect(false);
                }}
              >
                <T k="feedback.confirm" />
              </Button>
            </div>
          </div>
        ) : (
          <>
            <Button
              variant="outline"
              size="sm"
              className="flex-1 text-xs"
              onClick={() => onManageWorkspaces?.(account)}
            >
              <T k="cmd.workspaces" />
            </Button>
            <Button
              variant="ghost"
              size="sm"
              className="text-xs text-error-600 hover:bg-error-50 dark:hover:bg-error-950/40"
              onClick={() => setIsConfirmingDisconnect(true)}
            >
              <T k="common.disconnect" />
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
