import { apiClient } from '../lib/api/client';
import { organizationsApi } from '../lib/api/organizations';
import { useTenantStore } from '../lib/tenant/tenant-store';
import { queryClient } from '../lib/query/query-client';

describe('Organization Management API & State', () => {
  beforeEach(() => {
    useTenantStore.getState().resetTenantState();
    queryClient.clear();
    jest.clearAllMocks();
  });

  it('lists accessible organizations using organizationsApi.list', async () => {
    const mockOrgs = [
      { _id: 'org-1', name: 'Acme Global', slug: 'acme-global' },
      { _id: 'org-2', name: 'Beta Studios', slug: 'beta-studios' },
    ];

    jest.spyOn(apiClient, 'get').mockResolvedValueOnce(mockOrgs as any);

    const result = await organizationsApi.list();
    expect(result).toHaveLength(2);
    expect(result[0].name).toBe('Acme Global');
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/organizations', { skipTenantContext: true });
  });

  it('creates an organization and retrieves metadata', async () => {
    const newOrg = {
      _id: 'org-3',
      name: 'Gamma Corp',
      slug: 'gamma-corp',
      industry: 'technology',
      billingEmail: 'billing@gamma.com',
    };

    jest.spyOn(apiClient, 'post').mockResolvedValueOnce(newOrg as any);

    const created = await organizationsApi.create({
      name: 'Gamma Corp',
      slug: 'gamma-corp',
      industry: 'technology',
      billingEmail: 'billing@gamma.com',
    });

    expect(created._id).toBe('org-3');
    expect(created.slug).toBe('gamma-corp');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/organizations',
      expect.objectContaining({ name: 'Gamma Corp' }),
      { skipTenantContext: true }
    );
  });

  it('transfers organization ownership', async () => {
    jest.spyOn(apiClient, 'post').mockResolvedValueOnce({
      message: 'Ownership transferred successfully',
    } as any);

    const res = await organizationsApi.transferOwnership('org-1', 'user-2');
    expect(res.message).toBe('Ownership transferred successfully');
    expect(apiClient.post).toHaveBeenCalledWith(
      '/api/v1/organizations/org-1/transfer-ownership',
      { newOwnerId: 'user-2' }
    );
  });
});
