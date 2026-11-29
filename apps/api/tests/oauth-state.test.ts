import { OAuthStateService } from '../src/modules/auth/oauth/oauth-state.service';

describe('OAuthStateService (Phase 2 Validation)', () => {
  const service = new OAuthStateService();

  it('should generate HMAC signed state and verify valid state', () => {
    const returnUrl = '/app/dashboard';
    const state = service.generateState(returnUrl);

    expect(state).toContain('.');
    const verified = service.verifyState(state);
    expect(verified.returnUrl).toBe(returnUrl);
    expect(verified.nonce).toBeDefined();
    expect(verified.timestamp).toBeDefined();
  });

  it('should reject tampered OAuth state (CSRF mitigation)', () => {
    const state = service.generateState('/dashboard');
    const [payload] = state.split('.');
    const forgedState = `${payload}.invalidsignature123`;

    expect(() => service.verifyState(forgedState)).toThrow('OAuth state signature verification failed');
  });

  it('should reject expired state', () => {
    const oldTimestamp = Date.now() - 15 * 60 * 1000; // 15 minutes ago
    const payload = { nonce: 'test', returnUrl: '/dash', timestamp: oldTimestamp };
    const base64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
    // Generate signature using internal secret
    const crypto = require('crypto');
    const { config } = require('../src/config/index');
    const sig = crypto.createHmac('sha256', config.jwtSecret).update(base64).digest('base64url');
    const expiredState = `${base64}.${sig}`;

    expect(() => service.verifyState(expiredState)).toThrow('OAuth state has expired');
  });
});
