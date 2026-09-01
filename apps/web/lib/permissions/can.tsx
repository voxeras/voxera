import * as React from 'react';
import { usePermission } from './use-permission';
import { Tooltip } from '@voxera/ui';
import type { Permission } from '@voxera/types';

export interface CanProps {
  permission: Permission | string;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  disabledTooltip?: React.ReactNode;
  mode?: 'hide' | 'disable';
}

export function Can({
  permission,
  children,
  fallback = null,
  disabledTooltip = 'You do not have permission to perform this action',
  mode = 'hide',
}: CanProps) {
  const { hasPermission } = usePermission();
  const isAllowed = hasPermission(permission);

  if (isAllowed) {
    return <>{children}</>;
  }

  if (mode === 'hide') {
    return <>{fallback}</>;
  }

  return (
    <Tooltip content={disabledTooltip}>
      <span className="inline-flex cursor-not-allowed opacity-50 pointer-events-none">
        {children}
      </span>
    </Tooltip>
  );
}

export { Can as PermissionGate };
