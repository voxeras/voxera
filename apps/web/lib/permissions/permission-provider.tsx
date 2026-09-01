import * as React from 'react';
import { PermissionContext, matchPermission } from './use-permission';
import { DEFAULT_ORG_ROLES, DEFAULT_WORKSPACE_ROLES } from '@voxera/constants';
import type { OrgRole, WorkspaceRole } from '@voxera/types';

export interface PermissionProviderProps {
  children: React.ReactNode;
  orgRole?: OrgRole | null;
  workspaceRole?: WorkspaceRole | null;
  customPermissions?: string[];
}

export function PermissionProvider({
  children,
  orgRole,
  workspaceRole,
  customPermissions = [],
}: PermissionProviderProps) {
  const permissions = React.useMemo(() => {
    const permSet = new Set<string>(customPermissions);

    // Add org role permissions
    if (orgRole && DEFAULT_ORG_ROLES[orgRole]) {
      (DEFAULT_ORG_ROLES[orgRole].permissions as readonly string[]).forEach((p) => permSet.add(p));
    }

    // Add workspace role permissions
    if (workspaceRole && DEFAULT_WORKSPACE_ROLES[workspaceRole]) {
      (DEFAULT_WORKSPACE_ROLES[workspaceRole].permissions as readonly string[]).forEach((p) => permSet.add(p));
    }

    return Array.from(permSet);
  }, [orgRole, workspaceRole, customPermissions]);

  const hasPermission = React.useCallback(
    (permission: string) => matchPermission(permissions, permission),
    [permissions]
  );

  const hasAllPermissions = React.useCallback(
    (reqList: string[]) => reqList.every((p) => matchPermission(permissions, p)),
    [permissions]
  );

  const hasAnyPermission = React.useCallback(
    (reqList: string[]) => reqList.some((p) => matchPermission(permissions, p)),
    [permissions]
  );

  const value = React.useMemo(
    () => ({
      permissions,
      orgRole: orgRole || null,
      workspaceRole: workspaceRole || null,
      hasPermission,
      hasAllPermissions,
      hasAnyPermission,
    }),
    [permissions, orgRole, workspaceRole, hasPermission, hasAllPermissions, hasAnyPermission]
  );

  return (
    <PermissionContext.Provider value={value}>
      {children}
    </PermissionContext.Provider>
  );
}
