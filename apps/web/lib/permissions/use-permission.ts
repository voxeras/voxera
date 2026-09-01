import * as React from 'react';
import type { Permission } from '@voxera/types';

export function matchPermission(userPermissions: string[], requiredPermission: string): boolean {
  if (!userPermissions || userPermissions.length === 0) return false;
  if (userPermissions.includes('*:*')) return true;
  if (userPermissions.includes(requiredPermission)) return true;

  const [reqResource] = requiredPermission.split(':');
  if (reqResource && userPermissions.includes(`${reqResource}:*`)) {
    return true;
  }

  return false;
}

export interface PermissionContextValue {
  permissions: string[];
  orgRole?: string | null;
  workspaceRole?: string | null;
  hasPermission: (permission: Permission | string) => boolean;
  hasAllPermissions: (permissions: (Permission | string)[]) => boolean;
  hasAnyPermission: (permissions: (Permission | string)[]) => boolean;
}

export const PermissionContext = React.createContext<PermissionContextValue>({
  permissions: [],
  orgRole: null,
  workspaceRole: null,
  hasPermission: () => false,
  hasAllPermissions: () => false,
  hasAnyPermission: () => false,
});

export function usePermission() {
  return React.useContext(PermissionContext);
}

export function useHasPermission(permission: Permission | string): boolean {
  const { hasPermission } = usePermission();
  return hasPermission(permission);
}
