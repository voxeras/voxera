import { ProviderRateLimitModel } from '@voxera/db/models/provider-rate-limit.model';

export class ProviderRateLimitService {
  /**
   * Records updated rate-limit status from upstream provider API headers.
   */
  public async recordRateLimit(params: {
    provider: string;
    accountId?: string;
    organizationId?: string;
    limit: number;
    remaining: number;
    resetAt: Date;
  }): Promise<void> {
    const { provider, accountId = 'global', organizationId, limit, remaining, resetAt } = params;

    await ProviderRateLimitModel.findOneAndUpdate(
      { provider, accountId },
      {
        $set: {
          organizationId,
          limit,
          remaining,
          resetAt,
          lastUpdatedAt: new Date(),
        },
      },
      { upsert: true, returnDocument: 'after' }
    );
  }

  /**
   * Checks if an account on a provider is currently rate-limited.
   * Returns remaining cooldown in seconds.
   */
  public async isRateLimited(
    provider: string,
    accountId = 'global'
  ): Promise<{ isLimited: boolean; resetInSeconds: number }> {
    const record = await ProviderRateLimitModel.findOne({ provider, accountId });
    if (!record) {
      return { isLimited: false, resetInSeconds: 0 };
    }

    const now = Date.now();
    const resetTime = record.resetAt.getTime();

    if (record.remaining <= 0 && resetTime > now) {
      const resetInSeconds = Math.ceil((resetTime - now) / 1000);
      return { isLimited: true, resetInSeconds };
    }

    return { isLimited: false, resetInSeconds: 0 };
  }

  /**
   * Lists rate limit statuses for all connected accounts in an organization.
   */
  public async getOrgRateLimits(organizationId: string) {
    const records = await ProviderRateLimitModel.find({ organizationId });
    const now = Date.now();

    return records.map((r) => ({
      provider: r.provider,
      accountId: r.accountId,
      limit: r.limit,
      remaining: r.remaining,
      isThrottled: r.remaining <= 0 && r.resetAt.getTime() > now,
      resetAt: r.resetAt.toISOString(),
      lastUpdatedAt: r.lastUpdatedAt.toISOString(),
    }));
  }
}

export const providerRateLimitService = new ProviderRateLimitService();
