import { countOrgRequest, enforceOrgRateLimit, orgBudget, resetOrgRateLimitState } from '../src/common/middleware/org-rate-limit';
import { entitlementService } from '../src/modules/billing/entitlement.service';

const reqFor = (organizationId: string) => ({ tenantContext: { organizationId } }) as never;
const resStub = () => {
  const headers: Record<string, string> = {};
  return { headers, setHeader: (k: string, v: string) => (headers[k] = v) } as never as { headers: Record<string, string>; setHeader: (k: string, v: string) => void };
};

describe('per-organization rate limit', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetOrgRateLimitState();
  });

  it('gives higher plans a bigger budget, and unknown plans the free one', () => {
    expect(orgBudget('free')).toBe(300);
    expect(orgBudget('plan_business')).toBe(3000);
    expect(orgBudget('plan_professional')).toBe(1200);
    expect(orgBudget('mystery')).toBe(300);
  });

  it('counts per organization in one-minute windows', async () => {
    const t = Date.UTC(2026, 10, 28, 10, 0, 30);
    expect((await countOrgRequest('a', t)).count).toBe(1);
    expect((await countOrgRequest('a', t + 1000)).count).toBe(2);
    expect((await countOrgRequest('b', t)).count).toBe(1);
    expect((await countOrgRequest('a', t + 60_000)).count).toBe(1);
  });

  it('returns 429 once a free organization goes over 300 requests in a minute', async () => {
    jest.spyOn(entitlementService, 'getEntitlement').mockResolvedValue({ planSlug: 'free' } as never);
    let lastError: any = null;
    for (let i = 0; i < 301; i++) {
      const res = resStub();
      await enforceOrgRateLimit(reqFor('org-free'), res as never, (err?: unknown) => (lastError = err || null));
      if (i === 299) expect(lastError).toBeNull();
    }
    expect(lastError).toMatchObject({ statusCode: 429, code: 'RATE_LIMITED' });
    expect(lastError.details).toMatchObject({ scope: 'organization', limit: 300 });
    // The plan is read once per minute, not on every request.
    expect(entitlementService.getEntitlement).toHaveBeenCalledTimes(1);
  });

  it('counts a request once even when the tenant is resolved twice', async () => {
    jest.spyOn(entitlementService, 'getEntitlement').mockResolvedValue({ planSlug: 'free' } as never);
    const req = reqFor('org-twice');
    const next = jest.fn();
    await enforceOrgRateLimit(req, resStub() as never, next);
    await enforceOrgRateLimit(req, resStub() as never, next);
    expect((await countOrgRequest('org-twice')).count).toBe(2);
  });

  it('lets requests through when the plan lookup fails', async () => {
    jest.spyOn(entitlementService, 'getEntitlement').mockRejectedValue(new Error('db down'));
    const next = jest.fn();
    await enforceOrgRateLimit(reqFor('org-x'), resStub() as never, next);
    expect(next).toHaveBeenCalledWith();
  });
});
