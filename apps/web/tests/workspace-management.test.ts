import { apiClient } from '../lib/api/client';
import { workspacesApi } from '../lib/api/workspaces';
import { useTenantStore } from '../lib/tenant/tenant-store';
import { queryClient } from '../lib/query/query-client';

describe('Workspace Management API & State', () => {
  beforeEach(() => {
    useTenantStore.getState().resetTenantState();
    queryClient.clear();
    jest.clearAllMocks();
  });

  it('lists workspaces scoped to the active tenant', async () => {
    const mockWorkspaces = [
      { _id: 'ws-1', name: 'Brand Marketing', slug: 'brand-marketing', color: '#6366F1' },
      { _id: 'ws-2', name: 'Product Growth', slug: 'product-growth', color: '#10B981' },
    ];

    jest.spyOn(apiClient, 'get').mockResolvedValueOnce(mockWorkspaces as any);

    const result = await workspacesApi.list();
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Brand Marketing');
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/workspaces');
  });

  it('creates workspace with color and timezone settings', async () => {
    const newWs = {
      _id: 'ws-3',
      name: 'Creative Studio',
      slug: 'creative-studio',
      color: '#EC4899',
      timezone: 'America/New_York',
    };

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce(newWs as any);

    const created = await workspacesApi.create({
      name: 'Creative Studio',
      slug: 'creative-studio',
      color: '#EC4899',
      timezone: 'America/New_York',
    });

    expect(created._id).toBe('ws-3');
    expect(created.color).toBe('#EC4899');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/workspaces',
      expect.objectContaining({ name: 'Creative Studio', color: '#EC4899' })
    );
  });

  it('adds and updates workspace member permissions', async () => {
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      userId: 'user-2',
      workspaceId: 'ws-1',
      workspaceRole: 'editor',
    } as any);

    const added = await workspacesApi.addMember('ws-1', {
      userId: 'user-2',
      workspaceRole: 'editor',
    });

    expect(added.workspaceRole).toBe('editor');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/workspaces/ws-1/members',
      { userId: 'user-2', workspaceRole: 'editor' }
    );
  });
});
