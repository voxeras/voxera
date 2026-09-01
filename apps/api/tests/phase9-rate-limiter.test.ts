import { Request, Response } from 'express';
import { distributedRateLimiter, getRateLimitKey } from '../src/common/middleware/distributed-rate-limiter';
import { providerRateLimitService } from '../src/modules/social/provider-rate-limit.service';
import { ProviderRateLimitModel } from '../src/database/models/provider-rate-limit.model';

jest.mock('../src/database/models/provider-rate-limit.model', () => ({
  ProviderRateLimitModel: {
    findOneAndUpdate: jest.fn().mockResolvedValue({}),
    findOne: jest.fn(),
    find: jest.fn().mockResolvedValue([]),
  },
}));

describe('Phase 9: Distributed Rate Limiting & Provider Limits', () => {
  it('should extract correct identifiers for different rate-limiting scopes', () => {
    const mockReq = {
      ip: '192.168.1.100',
      user: { id: 'usr-999' },
      tenantContext: { organizationId: 'org-111', workspaceId: 'ws-222' },
      headers: { 'x-api-key': 'vk_live_abc123' },
    } as unknown as Request;

    expect(getRateLimitKey(mockReq, 'ip')).toBe('192.168.1.100');
    expect(getRateLimitKey(mockReq, 'user')).toBe('usr-999');
    expect(getRateLimitKey(mockReq, 'organization')).toBe('org-111');
    expect(getRateLimitKey(mockReq, 'workspace')).toBe('ws-222');
    expect(getRateLimitKey(mockReq, 'api_key')).toBe('vk_live_abc123');
  });

  it('should allow requests within limit and block when maxRequests is exceeded', async () => {
    const limiter = distributedRateLimiter({
      scope: 'ip',
      maxRequests: 2,
      windowSeconds: 60,
      prefix: 'test_rl',
    });

    const headers: Record<string, any> = {};
    let responseStatus: number | null = null;
    let responseBody: any = null;

    const createReqRes = () => {
      const req = { ip: '10.0.0.1', headers: {} } as Request;
      const res = {
        setHeader: (k: string, v: any) => { headers[k] = v; },
        status: (code: number) => {
          responseStatus = code;
          return {
            json: (body: any) => { responseBody = body; },
          };
        },
      } as unknown as Response;
      const next = jest.fn();
      return { req, res, next };
    };

    // Request 1: Allowed
    const call1 = createReqRes();
    await limiter(call1.req, call1.res, call1.next);
    expect(call1.next).toHaveBeenCalled();
    expect(headers['RateLimit-Limit']).toBe(2);
    expect(headers['RateLimit-Remaining']).toBe(1);

    // Request 2: Allowed
    const call2 = createReqRes();
    await limiter(call2.req, call2.res, call2.next);
    expect(call2.next).toHaveBeenCalled();
    expect(headers['RateLimit-Remaining']).toBe(0);

    // Request 3: Blocked (429)
    const call3 = createReqRes();
    await limiter(call3.req, call3.res, call3.next);
    expect(call3.next).not.toHaveBeenCalled();
    expect(responseStatus).toBe(429);
    expect(responseBody?.error?.code).toBe('RATE_LIMITED');
    expect(headers['Retry-After']).toBe(60);
  });

  it('should accurately calculate provider account throttling', async () => {
    (ProviderRateLimitModel.findOne as jest.Mock).mockResolvedValueOnce({
      provider: 'twitter',
      accountId: 'acc-tw-1',
      limit: 100,
      remaining: 0,
      resetAt: new Date(Date.now() + 600000), // resets in 10 minutes
    });

    await providerRateLimitService.recordRateLimit({
      provider: 'twitter',
      accountId: 'acc-tw-1',
      limit: 100,
      remaining: 0,
      resetAt: new Date(Date.now() + 600000),
    });

    const status = await providerRateLimitService.isRateLimited('twitter', 'acc-tw-1');
    expect(status.isLimited).toBe(true);
    expect(status.resetInSeconds).toBeGreaterThan(0);

    // Unthrottled account
    (ProviderRateLimitModel.findOne as jest.Mock).mockResolvedValueOnce(null);
    const unthrottled = await providerRateLimitService.isRateLimited('twitter', 'acc-tw-other');
    expect(unthrottled.isLimited).toBe(false);
  });
});
