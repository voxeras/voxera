import type { Request } from 'express';
import { normalizePlanSlug, getBasePlan, yearlySavingsPercent } from '@voxera/constants';
import { rateLimitUserId } from '../src/common/middleware/rate-limiter';
import { redactUrl } from '../src/common/middleware/request-logger';
import { tokenService } from '../src/modules/auth/token.service';
import extendedAnalyticsRouter from '../src/modules/analytics/extended-analytics.routes';

const req = (init: { authorization?: string; query?: Record<string, string> }) =>
  ({ headers: { authorization: init.authorization }, query: init.query || {} }) as unknown as Request;

describe('Week 1 hardening', () => {
  describe('rate limiting is per user once signed in', () => {
    const token = tokenService.generateAccessToken({ userId: 'user-42', email: 'a@b.co', sessionId: 's1' });

    it('identifies the user from a bearer token or the stream token query param', () => {
      expect(rateLimitUserId(req({ authorization: `Bearer ${token}` }))).toBe('user-42');
      expect(rateLimitUserId(req({ query: { token } }))).toBe('user-42');
    });

    it('falls back to per-IP limits for anonymous or forged tokens', () => {
      expect(rateLimitUserId(req({}))).toBeNull();
      expect(rateLimitUserId(req({ authorization: 'Bearer not-a-jwt' }))).toBeNull();
      expect(rateLimitUserId(req({ authorization: `Bearer ${token.slice(0, -4)}abcd` }))).toBeNull();
    });
  });

  describe('request logs never contain credentials', () => {
    it('redacts tokens and OAuth codes from logged URLs', () => {
      const logged = redactUrl('/api/v1/notifications/stream?token=eyJhbGci.secret&organizationId=org-1');
      expect(logged).not.toContain('eyJhbGci');
      expect(logged).toContain('organizationId=org-1');
      expect(redactUrl('/api/v1/social/x/callback?code=abc&state=xyz')).not.toMatch(/abc|xyz/);
      expect(redactUrl('/health')).toBe('/health');
    });
  });

  describe('single plan catalog', () => {
    it('normalizes legacy and stored plan ids, rejecting unknown ones', () => {
      expect(normalizePlanSlug('plan_pro')).toBe('pro');
      expect(normalizePlanSlug('professional')).toBe('pro');
      // Legacy Starter checkouts were charged the Pro price, so they are honoured as Pro.
      expect(normalizePlanSlug('plan_starter')).toBe('pro');
      expect(normalizePlanSlug('platinum')).toBeNull();
      expect(normalizePlanSlug(undefined)).toBeNull();
    });

    it('resolves limits from the catalog and defaults unknown plans to Free', () => {
      expect(getBasePlan('plan_business').limits.workspaces).toBe(100);
      expect(getBasePlan('nonsense').slug).toBe('free');
    });

    it('computes the real yearly saving instead of a hardcoded label', () => {
      expect(yearlySavingsPercent(79, 790)).toBe(17);
      expect(yearlySavingsPercent(0, 0)).toBe(0);
    });
  });

  describe('analytics plan gating', () => {
    it('gates only the Business analytics paths, not core analytics', () => {
      // Router-level middleware layers (no .route) run for every request entering the router.
      const layers = (extendedAnalyticsRouter as any).stack.filter((layer: any) => !layer.route);
      for (const layer of layers) {
        expect(layer.regexp.test('/overview')).toBe(false);
        expect(layer.regexp.test('/audience')).toBe(false);
      }
      expect(layers.some((layer: any) => layer.regexp.test('/dashboards'))).toBe(true);
    });
  });
});
