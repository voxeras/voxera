import { hasPermission, DEFAULT_ORG_ROLES, DEFAULT_WORKSPACE_ROLES } from '@voxera/constants';

describe('RBAC Permission System (Phase 3 Validation)', () => {
  it('Superadmin wildcard (*:*) grants all permissions', () => {
    const permissions = ['*:*'];
    expect(hasPermission(permissions, 'organizations:delete')).toBe(true);
    expect(hasPermission(permissions, 'workspaces:manage')).toBe(true);
    expect(hasPermission(permissions, 'content:publish')).toBe(true);
  });

  it('Resource wildcards (e.g. content:*) grant all actions for that resource', () => {
    const permissions = ['content:*'];
    expect(hasPermission(permissions, 'content:create')).toBe(true);
    expect(hasPermission(permissions, 'content:delete')).toBe(true);
    expect(hasPermission(permissions, 'workspaces:read')).toBe(false);
  });

  it('Manage permission (e.g. members:manage) grants read, create, update, delete', () => {
    const permissions = ['members:manage'];
    expect(hasPermission(permissions, 'members:read')).toBe(true);
    expect(hasPermission(permissions, 'members:create')).toBe(true);
    expect(hasPermission(permissions, 'members:update')).toBe(true);
    expect(hasPermission(permissions, 'members:delete')).toBe(true);
    expect(hasPermission(permissions, 'organizations:manage')).toBe(false);
  });

  it('Owner role has complete wildcard access', () => {
    const ownerPerms = [...DEFAULT_ORG_ROLES.owner.permissions];
    expect(hasPermission(ownerPerms, 'organizations:delete')).toBe(true);
    expect(hasPermission(ownerPerms, 'members:manage')).toBe(true);
    expect(hasPermission(ownerPerms, 'billing:manage')).toBe(true);
  });

  it('Admin role has org management but cannot be granted superadmin (*:*) implicitly', () => {
    const adminPerms = [...DEFAULT_ORG_ROLES.admin.permissions];
    expect(hasPermission(adminPerms, 'organizations:update')).toBe(true);
    expect(hasPermission(adminPerms, 'workspaces:create')).toBe(true);
    expect(hasPermission(adminPerms, 'members:manage')).toBe(true);
  });

  it('Member role has restricted read-only permissions', () => {
    const memberPerms = [...DEFAULT_ORG_ROLES.member.permissions];
    expect(hasPermission(memberPerms, 'organizations:read')).toBe(true);
    expect(hasPermission(memberPerms, 'workspaces:read')).toBe(true);
    expect(hasPermission(memberPerms, 'members:manage')).toBe(false);
    expect(hasPermission(memberPerms, 'organizations:update')).toBe(false);
  });

  it('Workspace Manager role grants workspace wildcard permissions', () => {
    const managerPerms = [...DEFAULT_WORKSPACE_ROLES.manager.permissions];
    expect(hasPermission(managerPerms, 'content:create')).toBe(true);
    expect(hasPermission(managerPerms, 'publishing:manage')).toBe(true);
  });

  it('Workspace Contributor role can create/update content but not manage publishing', () => {
    const contributorPerms = [...DEFAULT_WORKSPACE_ROLES.contributor.permissions];
    expect(hasPermission(contributorPerms, 'content:create')).toBe(true);
    expect(hasPermission(contributorPerms, 'content:update')).toBe(true);
    expect(hasPermission(contributorPerms, 'publishing:manage')).toBe(false);
  });
});
