import { TokenService } from '../src/modules/auth/token.service';

describe('TokenService (Phase 2 Validation)', () => {
  const tokenService = new TokenService();

  it('should generate signed JWT access tokens and decode valid payload', () => {
    const payload = {
      userId: '507f1f77bcf86cd799439011',
      email: 'alex@voxera.io',
      sessionId: 'sess-12345',
    };

    const token = tokenService.generateAccessToken(payload);
    expect(typeof token).toBe('string');
    expect(token.split('.')).toHaveLength(3);

    const decoded = tokenService.verifyAccessToken(token);
    expect(decoded.sub).toBe(payload.userId);
    expect(decoded.email).toBe(payload.email);
    expect(decoded.sessionId).toBe(payload.sessionId);
    expect(decoded.type).toBe('access');
  });

  it('should reject tampered or invalid JWT access tokens', () => {
    const payload = {
      userId: '507f1f77bcf86cd799439011',
      email: 'alex@voxera.io',
      sessionId: 'sess-12345',
    };

    const token = tokenService.generateAccessToken(payload);
    const tampered = token.slice(0, -5) + 'xxxxx';

    expect(() => tokenService.verifyAccessToken(tampered)).toThrow();
  });

  it('should generate high-entropy opaque refresh tokens and SHA-256 hashes', () => {
    const token1 = tokenService.generateOpaqueRefreshToken();
    const token2 = tokenService.generateOpaqueRefreshToken();

    expect(token1).toHaveLength(96); // 48 bytes hex
    expect(token1).not.toBe(token2);

    const hash1 = tokenService.hashToken(token1);
    const hash2 = tokenService.hashToken(token1);
    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64); // SHA-256 hex
  });

  it('should generate secure verification and reset tokens', () => {
    const resetToken = tokenService.generateSecureToken(32);
    expect(resetToken).toHaveLength(64);
  });
});
