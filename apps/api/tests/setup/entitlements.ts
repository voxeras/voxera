/**
 * Default test stub for plan entitlements.
 *
 * Feature tests should not depend on billing state, so every organization is treated
 * as an active Enterprise customer with all features and no limits. Billing tests that
 * need the real behaviour can opt out with:
 *
 *   jest.unmock('../src/modules/billing/entitlement.service');
 */
jest.mock('../../src/modules/billing/entitlement.service', () => {
  const actual = jest.requireActual('../../src/modules/billing/entitlement.service');
  const unlimited = {
    planSlug: 'enterprise',
    planName: 'Enterprise',
    status: 'active',
    features: [
      'listening',
      'inbox',
      'automations',
      'integrations',
      'reports',
      'dashboards',
      'developer',
      'governance',
      'enterprise',
    ],
    limits: { workspaces: 1e9, socialAccounts: 1e9, members: 1e9, aiCredits: 1e9, storageMb: 1e9 },
  };
  const stub = {
    getEntitlement: async (organizationId: string) => ({ organizationId, ...unlimited }),
    assertWritable: () => undefined,
    assertFeature: async (organizationId: string) => ({ organizationId, ...unlimited }),
    assertRoom: async () => undefined,
    assertStorage: async () => undefined,
    addStorage: async () => undefined,
    releaseStorage: async () => undefined,
    reserveAiCredits: async () => undefined,
    releaseAiCredits: async () => undefined,
  };
  return {
    ...actual,
    // Plain object (not a Proxy) so individual tests can still jest.spyOn() a method.
    entitlementService: Object.assign(Object.create(actual.entitlementService), stub),
    syncOrganizationBillingFields: async () => undefined,
  };
});
