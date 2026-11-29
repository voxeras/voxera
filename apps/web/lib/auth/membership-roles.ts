import type { OrgRole, WorkspaceRole } from '@voxera/types';

/**
 * Reads the signed-in user's roles from the active organization/workspace objects.
 * The API returns them as `orgRole` / `workspaceRole`; `role` is accepted for older payloads.
 */
export function membershipRoles(
  organization: unknown,
  workspace: unknown
): { orgRole: OrgRole | null; workspaceRole: WorkspaceRole | null } {
  const org = (organization || {}) as { orgRole?: OrgRole; role?: OrgRole };
  const ws = (workspace || {}) as { workspaceRole?: WorkspaceRole; role?: WorkspaceRole };
  return {
    orgRole: org.orgRole || org.role || null,
    workspaceRole: ws.workspaceRole || ws.role || null,
  };
}
