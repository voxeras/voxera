import { apiClient } from '../lib/api/client';
import { organizationsApi } from '../lib/api/organizations';
import { workspacesApi } from '../lib/api/workspaces';

describe('Tenant Deletion & Destructive Workflows', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('deletes organization through organizationsApi.delete', async () => {
    jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      message: 'Organization deleted successfully',
    } as any);

    const res = await organizationsApi.delete('org-1');
    expect(res.message).toBe('Organization deleted successfully');
    expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/organizations/org-1');
  });

  it('leaves organization through organizationsApi.leave', async () => {
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      message: 'Left organization successfully',
    } as any);

    const res = await organizationsApi.leave('org-1');
    expect(res.message).toBe('Left organization successfully');
    expect(apiClient.post).toHaveBeenCalledWith('/api/v1/organizations/org-1/leave', {});
  });

  it('deletes workspace through workspacesApi.delete', async () => {
    jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      message: 'Workspace deleted successfully',
    } as any);

    const res = await workspacesApi.delete('ws-1');
    expect(res.message).toBe('Workspace deleted successfully');
    expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/workspaces/ws-1');
  });
});
