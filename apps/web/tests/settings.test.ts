import { DEFAULT_ORG_ROLES, DEFAULT_WORKSPACE_ROLES, RESOURCES } from '@voxera/constants';

describe('Settings & RBAC Matrix Constants', () => {
  it('contains valid organization and workspace role permissions', () => {
    expect(DEFAULT_ORG_ROLES.owner.permissions).toContain('*:*');
    expect(DEFAULT_ORG_ROLES.admin.permissions).toContain('organizations:update');
    expect(DEFAULT_ORG_ROLES.member.permissions).toContain('organizations:read');

    expect(DEFAULT_WORKSPACE_ROLES.manager.permissions).toContain('*:*');
    expect(DEFAULT_WORKSPACE_ROLES.editor.permissions).toContain('content:create');
    expect(DEFAULT_WORKSPACE_ROLES.contributor.permissions).toContain('content:create');
    expect(DEFAULT_WORKSPACE_ROLES.analyst.permissions).toContain('analytics:read');
    expect(DEFAULT_WORKSPACE_ROLES.viewer.permissions).toContain('content:read');
  });

  it('defines all required resource domains', () => {
    expect(RESOURCES).toContain('organizations');
    expect(RESOURCES).toContain('workspaces');
    expect(RESOURCES).toContain('members');
    expect(RESOURCES).toContain('content');
    expect(RESOURCES).toContain('publications');
    expect(RESOURCES).toContain('social_accounts');
    expect(RESOURCES).toContain('media');
    expect(RESOURCES).toContain('approvals');
  });
});
