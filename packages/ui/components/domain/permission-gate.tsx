import * as React from 'react';
import { Tooltip } from '../primitives/tooltip';

export interface PermissionGateProps {
  hasPermission: boolean;
  children: React.ReactNode;
  fallback?: React.ReactNode;
  disabledTooltip?: React.ReactNode;
  mode?: 'hide' | 'disable';
}

export function PermissionGate({
  hasPermission,
  children,
  fallback = null,
  disabledTooltip = 'You do not have permission to perform this action',
  mode = 'hide',
}: PermissionGateProps) {
  if (hasPermission) {
    return <>{children}</>;
  }

  if (mode === 'hide') {
    return <>{fallback}</>;
  }

  // Disabled mode: wrap child with tooltip and disable interactions
  return (
    <Tooltip content={disabledTooltip}>
      <div className="inline-flex cursor-not-allowed opacity-50 pointer-events-none">
        {children}
      </div>
    </Tooltip>
  );
}
