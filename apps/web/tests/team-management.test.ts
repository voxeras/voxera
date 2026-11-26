import { apiClient } from '../lib/api/client';
import { organizationsApi } from '../lib/api/organizations';

describe('Team & Member Management API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('lists organization members with assigned roles', async () => {
    const mockMembers = [
      { id: 'm-1', userId: 'u-1', email: 'alice@acme.com', orgRole: 'owner', status: 'active' },
      { id: 'm-2', userId: 'u-2', email: 'bob@acme.com', orgRole: 'admin', status: 'active' },
      { id: 'm-3', userId: 'u-3', email: 'charlie@acme.com', orgRole: 'member', status: 'invited' },
    ];

    jest.spyOn(apiClient, 'get').mockResolvedValueOnce(mockMembers as any);

    const members = await organizationsApi.getMembers('org-1');
    expect(members).toHaveLength(3);
    expect(members[0].orgRole).toBe('owner');
    expect(members[1].orgRole).toBe('admin');
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/organizations/org-1/members');
  });

  it('updates organization member role', async () => {
    jest.spyOn(apiClient, 'patch').mockResolvedValueOnce({
      id: 'm-2',
      orgRole: 'member',
    } as any);

    const updated = await organizationsApi.updateMemberRole('org-1', 'm-2', 'member');
    expect(updated.orgRole).toBe('member');
    expect(apiClient.patch).toHaveBeenCalledWith(
      '/api/v1/organizations/org-1/members/m-2',
      { orgRole: 'member' }
    );
  });

  it('removes member from organization', async () => {
    jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      message: 'Member removed successfully',
    } as any);

    const res = await organizationsApi.removeMember('org-1', 'm-3');
    expect(res.message).toBe('Member removed successfully');
    expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/organizations/org-1/members/m-3');
  });
});
