import * as React from 'react';
import { cn } from '../../utils/cn';
import { Avatar } from '../primitives/avatar';
import { ProviderBadge } from './provider-badge';
import type { SocialProviderType } from '@voxera/types';

export interface SocialAccountAvatarProps {
  avatarUrl?: string | null;
  name: string;
  handle?: string | null;
  provider: SocialProviderType | string;
  status?: 'active' | 'token_expired' | 'disconnected' | 'error' | 'pending';
  size?: 'sm' | 'md' | 'lg';
  showDetails?: boolean;
  className?: string;
}

export function SocialAccountAvatar({
  avatarUrl,
  name,
  handle,
  provider,
  status = 'active',
  size = 'md',
  showDetails = false,
  className,
}: SocialAccountAvatarProps) {
  const avatarSize = size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : 'md';

  return (
    <div className={cn('flex items-center gap-2.5', className)}>
      <Avatar
        src={avatarUrl}
        name={name}
        size={avatarSize}
        badge={<ProviderBadge provider={provider} variant="compact" status={status} />}
      />

      {showDetails && (
        <div className="flex flex-col min-w-0">
          <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
            {name}
          </span>
          {handle && (
            <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              @{handle.replace(/^@/, '')}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
