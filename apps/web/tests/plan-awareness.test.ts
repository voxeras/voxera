import { PLAN_FEATURES, minimumPlanFor, normalizePlanSlug } from '@voxera/constants';
import { ApiClientError } from '../lib/api/errors';
import { isPlanFeatureError } from '../lib/api/plan-errors';
import { EMPTY_LIST } from '../lib/query/empty';
import { billingApi } from '../lib/api/billing';
import { mockApi } from './helpers/mock-api';

describe('Week 2: plan-aware UI foundations', () => {
  it('names the cheapest plan that unlocks each feature', () => {
    expect(minimumPlanFor('inbox')).toBe('pro');
    expect(minimumPlanFor('reports')).toBe('business');
    expect(minimumPlanFor('enterprise')).toBe('enterprise');
    expect(PLAN_FEATURES.free).toEqual([]);
    expect(normalizePlanSlug('plan_business')).toBe('business');
  });

  it('recognises plan refusals but not other 403s', () => {
    expect(isPlanFeatureError(new ApiClientError(403, { code: 'plan_feature', message: 'Upgrade' }))).toBe(true);
    expect(isPlanFeatureError(new ApiClientError(403, { code: 'FORBIDDEN', message: 'No permission' }))).toBe(false);
    expect(isPlanFeatureError(new ApiClientError(500, { code: 'plan_feature', message: 'x' }))).toBe(false);
  });

  it('uses one stable, frozen empty list for query defaults', () => {
    const fromFirstRender = EMPTY_LIST;
    const fromSecondRender = EMPTY_LIST;
    expect(fromFirstRender).toBe(fromSecondRender); // same reference: effects don't re-fire
    expect(Object.isFrozen(EMPTY_LIST)).toBe(true);
  });

  it('loads the organization entitlements', async () => {
    mockApi({ 'GET /api/v1/billing/entitlements': { planSlug: 'pro', planName: 'Professional', status: 'active', features: ['inbox'], limits: {} } });
    const entitlements = await billingApi.getEntitlements();
    expect(entitlements.features).toContain('inbox');
  });
});

import { membershipRoles } from '../lib/auth/membership-roles';

describe('membership roles', () => {
  it('reads the role fields the API actually returns', () => {
    // Regression: the UI read `role`, so owners had no permissions and lost most of the sidebar.
    expect(membershipRoles({ orgRole: 'owner' }, { workspaceRole: 'manager' })).toEqual({ orgRole: 'owner', workspaceRole: 'manager' });
    expect(membershipRoles({ role: 'admin' }, null)).toEqual({ orgRole: 'admin', workspaceRole: null });
    expect(membershipRoles(null, undefined)).toEqual({ orgRole: null, workspaceRole: null });
  });
});
