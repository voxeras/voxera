import crypto from 'crypto';
import { SupportedRegion, RegionResolver } from '../regions/region-resolver';

export type ShardStrategy = 'single' | 'hash' | 'region' | 'dedicated';

export interface ShardInfo {
  shardId: string;
  strategy: ShardStrategy;
  databaseUri?: string;
  region: SupportedRegion;
}

export class TenantShardResolver {
  private static strategy: ShardStrategy = 'single';
  private static totalShards = 16;

  public static setStrategy(strategy: ShardStrategy, totalShards = 16): void {
    this.strategy = strategy;
    this.totalShards = totalShards;
  }

  public static resolveShard(params: {
    organizationId: string;
    region?: SupportedRegion;
  }): ShardInfo {
    const region = params.region || RegionResolver.resolveRegion(params.organizationId);

    switch (this.strategy) {
      case 'hash': {
        const hash = crypto.createHash('md5').update(params.organizationId).digest('hex');
        const shardNum = (parseInt(hash.slice(0, 4), 16) % this.totalShards) + 1;
        return {
          shardId: `shard-${region}-${shardNum}`,
          strategy: 'hash',
          region,
        };
      }

      case 'region':
        return {
          shardId: `shard-${region}-main`,
          strategy: 'region',
          region,
        };

      case 'dedicated':
        return {
          shardId: `shard-dedicated-${params.organizationId}`,
          strategy: 'dedicated',
          region,
        };

      case 'single':
      default:
        return {
          shardId: 'shard-primary',
          strategy: 'single',
          region,
        };
    }
  }
}
