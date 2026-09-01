import { matchPermission } from '../lib/permissions/use-permission';

describe('RBAC Frontend Permission Matching', () => {
  it('matches exact permissions', () => {
    const userPermissions = ['content:create', 'content:read', 'workspaces:read'];

    expect(matchPermission(userPermissions, 'content:create')).toBe(true);
    expect(matchPermission(userPermissions, 'content:read')).toBe(true);
    expect(matchPermission(userPermissions, 'content:delete')).toBe(false);
  });

  it('matches universal wildcard *:*', () => {
    const ownerPermissions = ['*:*'];

    expect(matchPermission(ownerPermissions, 'organizations:delete')).toBe(true);
    expect(matchPermission(ownerPermissions, 'publishing:publish')).toBe(true);
    expect(matchPermission(ownerPermissions, 'billing:manage')).toBe(true);
  });

  it('matches resource wildcards like content:*', () => {
    const editorPermissions = ['content:*', 'media:read'];

    expect(matchPermission(editorPermissions, 'content:create')).toBe(true);
    expect(matchPermission(editorPermissions, 'content:delete')).toBe(true);
    expect(matchPermission(editorPermissions, 'content:approve')).toBe(true);
    expect(matchPermission(editorPermissions, 'media:delete')).toBe(false);
  });

  it('returns false for empty permissions array', () => {
    expect(matchPermission([], 'content:read')).toBe(false);
  });
});
