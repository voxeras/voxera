import { RegionResolver, RegionalServiceResolver, TenantShardResolver } from '@voxera/platform';
import { CacheKeyFactory, TenantCache } from '@voxera/cache';

describe('Phase 10: Platform Scalability, Sharding & Tenant Cache', () => {
  it('should resolve region routing policies correctly', () => {
    RegionResolver.setTenantPolicy({
      organizationId: 'org-eu-residency',
      primaryRegion: 'eu-west',
      allowedRegions: ['eu-west'],
      failoverRegions: ['us-west'],
      dataResidencyMode: 'restricted',
    });

    const region = RegionResolver.resolveRegion('org-eu-residency');
    expect(region).toBe('eu-west');

    const serviceEndpoint = RegionalServiceResolver.getServiceEndpoint(
      'analytics-data',
      region
    );
    expect(serviceEndpoint).toBe('https://analytics-data.eu-west.voxera.internal');
  });

  it('should resolve tenant database shards with consistent hashing', () => {
    TenantShardResolver.setStrategy('hash', 16);

    const shard1 = TenantShardResolver.resolveShard({
      organizationId: 'org-shard-test-1',
      region: 'us-east',
    });

    const shard2 = TenantShardResolver.resolveShard({
      organizationId: 'org-shard-test-1',
      region: 'us-east',
    });

    expect(shard1.shardId).toBe(shard2.shardId);
    expect(shard1.strategy).toBe('hash');
    expect(shard1.region).toBe('us-east');
  });

  it('should format isolated cache keys using standard hierarchical namespace', () => {
    const key = CacheKeyFactory.create(
      { region: 'us-east', organizationId: 'org-123', workspaceId: 'ws-456' },
      'dashboard',
      'dash-789'
    );

    expect(key).toBe('voxera:v1:us-east:org-123:ws-456:dashboard:dash-789');
  });

  it('should protect against cache stampedes using single-flight mutex', async () => {
    const mockProvider = {
      get: jest.fn().mockResolvedValue(null),
      set: jest.fn().mockResolvedValue(undefined),
      delete: jest.fn().mockResolvedValue(undefined),
      deletePattern: jest.fn().mockResolvedValue(undefined),
      clear: jest.fn().mockReturnValue(undefined),
    };

    const cache = new TenantCache(mockProvider);
    const ctx = { region: 'us-east' as const, organizationId: 'org-stampede' };
    let factoryInvocationCount = 0;

    const expensiveFactory = async () => {
      factoryInvocationCount++;
      await new Promise((resolve) => setTimeout(resolve, 50));
      return { computed: 'heavy_analytics_result' };
    };

    // Trigger 10 concurrent requests for the same cold cache key simultaneously
    const results = await Promise.all([
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
      cache.getOrSet(ctx, 'analytics', 'heavy_calc', expensiveFactory),
    ]);

    // Factory should only have been called ONCE despite 10 concurrent requests
    expect(factoryInvocationCount).toBe(1);
    expect(results[0]).toEqual({ computed: 'heavy_analytics_result' });
    expect(results[9]).toEqual({ computed: 'heavy_analytics_result' });
  });
});
