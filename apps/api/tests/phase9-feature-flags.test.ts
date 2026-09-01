import { featureFlagService, hashToBucket } from '../src/modules/feature-flags/feature-flag.service';
import { FeatureFlagModel } from '../src/database/models/feature-flag.model';

jest.mock('../src/database/models/feature-flag.model', () => {
  const store = [
    { _id: 'ff-def-1', key: 'new-composer', name: 'New Composer', enabled: true, scope: 'global', rolloutPercentage: 100 },
    { _id: 'ff-def-2', key: 'social-listening-live', name: 'Social Listening', enabled: true, scope: 'global', rolloutPercentage: 100 },
  ];
  return {
    FeatureFlagModel: {
      find: jest.fn().mockImplementation((query?: any) => {
        if (!query || Object.keys(query).length === 0) return Promise.resolve(store);
        if (query.key) return Promise.resolve(store.filter((f) => f.key === query.key));
        return Promise.resolve(store);
      }),
      create: jest.fn().mockImplementation((data: any) => {
        const item = { _id: `ff-${Date.now()}`, ...data };
        store.push(item);
        return Promise.resolve(item);
      }),
      insertMany: jest.fn().mockImplementation((arr: any[]) => {
        store.push(...arr);
        return Promise.resolve(arr);
      }),
      findByIdAndUpdate: jest.fn().mockImplementation((id: string, update: any) => {
        const item = store.find((f) => f._id === id || f.key === id);
        if (item && update.$set) Object.assign(item, update.$set);
        return Promise.resolve(item);
      }),
      findByIdAndDelete: jest.fn().mockResolvedValue({ _id: 'deleted' }),
    },
  };
});

describe('Phase 9: Feature Flag Platform', () => {
  it('should deterministically assign the same bucket for an entity and key', () => {
    const bucket1 = hashToBucket('beta-composer', 'usr-123');
    const bucket2 = hashToBucket('beta-composer', 'usr-123');
    const bucket3 = hashToBucket('beta-composer', 'usr-456');

    expect(bucket1).toBe(bucket2);
    expect(bucket1).toBeGreaterThanOrEqual(0);
    expect(bucket1).toBeLessThan(100);
    // Different entities should typically yield different buckets
    expect(typeof bucket3).toBe('number');
  });

  it('should evaluate global feature flags with 100% rollout', async () => {
    await FeatureFlagModel.create({
      key: 'test-global-flag',
      name: 'Test Global Flag',
      enabled: true,
      scope: 'global',
      rolloutPercentage: 100,
    });

    const isEnabled = await featureFlagService.isEnabled('test-global-flag', { userId: 'user-any' });
    expect(isEnabled).toBe(true);
  });

  it('should override global flag with user-level target', async () => {
    const key = 'test-scoped-flag';

    // Global is disabled
    await FeatureFlagModel.create({
      key,
      name: 'Scoped Flag',
      enabled: false,
      scope: 'global',
      rolloutPercentage: 100,
    });

    // Enabled specifically for VIP user
    await FeatureFlagModel.create({
      key,
      name: 'Scoped Flag (VIP User)',
      enabled: true,
      scope: 'user',
      scopeId: 'usr-vip-007',
      rolloutPercentage: 100,
    });

    const regularUser = await featureFlagService.isEnabled(key, { userId: 'usr-regular' });
    expect(regularUser).toBe(false);

    const vipUser = await featureFlagService.isEnabled(key, { userId: 'usr-vip-007' });
    expect(vipUser).toBe(true);
  });

  it('should resolve flags dictionary for a tenant context', async () => {
    const resolved = await featureFlagService.resolveFlags({
      userId: 'usr-test',
      organizationId: 'org-test',
    });

    expect(typeof resolved).toBe('object');
    expect(typeof resolved['new-composer']).toBe('boolean');
  });
});
