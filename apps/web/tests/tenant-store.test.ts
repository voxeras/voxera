import { useTenantStore } from '../lib/tenant/tenant-store';
import { queryClient } from '../lib/query/query-client';

describe('Tenant Store & Cache Isolation', () => {
  beforeEach(() => {
    useTenantStore.getState().resetTenantState();
    queryClient.clear();
  });

  it('sets active organization and clears active workspace', () => {
    const org1 = {
      _id: 'org-1',
      name: 'Acme Corp',
      slug: 'acme-corp',
      billingEmail: 'billing@acme.com',
      planId: 'plan-1',
      subscriptionStatus: 'active',
      subscriptionId: null,
      trialEndsAt: null,
      usageCounters: { workspaces: 1, members: 2, socialAccounts: 3, aiCreditsUsed: 0, storageUsedBytes: 0, lastReconciledAt: null },
      settings: { defaultTimezone: 'UTC', defaultLocale: 'en', features: {} },
      logo: null,
      industry: null,
      website: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as any;

    const ws1 = {
      _id: 'ws-1',
      name: 'Marketing',
      slug: 'marketing',
      organizationId: 'org-1',
      description: null,
      color: '#6366F1',
      settings: { timezone: 'UTC', defaultApprovalWorkflowId: null },
      createdBy: 'user-1',
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as any;

    useTenantStore.getState().setActiveOrganization(org1);
    useTenantStore.getState().setActiveWorkspace(ws1);

    expect(useTenantStore.getState().activeOrganization?._id).toBe('org-1');
    expect(useTenantStore.getState().activeWorkspace?._id).toBe('ws-1');

    // Switching to org-2 should reset workspace
    const org2 = { ...org1, _id: 'org-2', name: 'Beta Inc' };
    useTenantStore.getState().setActiveOrganization(org2);

    expect(useTenantStore.getState().activeOrganization?._id).toBe('org-2');
    expect(useTenantStore.getState().activeWorkspace).toBeNull();
  });

  it('invalidates and removes previous organization cache on organization switch', () => {
    // Populate query cache for org-1
    queryClient.setQueryData(['organizations', 'org-1', 'content'], [{ id: 'c1', title: 'Post 1' }]);
    queryClient.setQueryData(['organizations', 'org-1', 'workspaces', 'ws-1', 'posts'], [{ id: 'p1' }]);

    expect(queryClient.getQueryData(['organizations', 'org-1', 'content'])).toBeDefined();

    // Set active org to org-1
    useTenantStore.getState().setActiveOrganization({ _id: 'org-1', name: 'Org 1' } as any);

    // Switch to org-2
    useTenantStore.getState().setActiveOrganization({ _id: 'org-2', name: 'Org 2' } as any);

    // org-1 cache MUST be completely removed to prevent cross-tenant data leaks
    expect(queryClient.getQueryData(['organizations', 'org-1', 'content'])).toBeUndefined();
    expect(queryClient.getQueryData(['organizations', 'org-1', 'workspaces', 'ws-1', 'posts'])).toBeUndefined();
  });
});
