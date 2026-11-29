import crypto from 'crypto';
import {
  base32Decode,
  base32Encode,
  decryptSecret,
  encryptSecret,
  hasAnyRole,
  loadStaffAuthConfig,
  signStaffAccessToken,
  totpCode,
  verifyStaffAccessToken,
  verifyTotp,
} from '../src';

const env = {
  NODE_ENV: 'test',
  STAFF_JWT_SECRET: 'x'.repeat(40),
  STAFF_ENCRYPTION_KEY: crypto.randomBytes(32).toString('hex'),
} as NodeJS.ProcessEnv;

describe('staff-auth config', () => {
  it('refuses to start without its own secrets', () => {
    expect(() => loadStaffAuthConfig('admin', { NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toThrow(/STAFF_JWT_SECRET/);
  });
  it('refuses a staff secret equal to the customer JWT secret', () => {
    expect(() => loadStaffAuthConfig('admin', { ...env, JWT_SECRET: env.STAFF_JWT_SECRET })).toThrow(/must differ/);
  });
  it('refuses to turn 2FA off in production', () => {
    expect(() => loadStaffAuthConfig('ops', { ...env, NODE_ENV: 'production', STAFF_REQUIRE_2FA: 'false' })).toThrow(/not allowed/);
  });
});

describe('TOTP', () => {
  // RFC 6238 appendix B, SHA-1 secret "12345678901234567890"
  const secret = base32Encode(Buffer.from('12345678901234567890'));
  it('matches the RFC 6238 test vectors', () => {
    expect(secret).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ');
    expect(totpCode(secret, 59_000)).toBe('287082');
    expect(totpCode(secret, 1_111_111_109_000)).toBe('081804');
  });
  it('accepts one step of drift and rejects others', () => {
    const now = 1_700_000_000_000;
    expect(verifyTotp(secret, totpCode(secret, now - 30_000), now)).toBe(true);
    expect(verifyTotp(secret, totpCode(secret, now - 90_000), now)).toBe(false);
    expect(verifyTotp(secret, 'abc123', now)).toBe(false);
  });
  it('round-trips base32', () => {
    const buf = crypto.randomBytes(20);
    expect(base32Decode(base32Encode(buf)).equals(buf)).toBe(true);
  });
});

describe('secrets and tokens', () => {
  const admin = loadStaffAuthConfig('admin', env);
  const ops = loadStaffAuthConfig('ops', env);
  it('encrypts TOTP secrets so tampering is detected', () => {
    const enc = encryptSecret('JBSWY3DPEHPK3PXP', admin.encryptionKey);
    expect(decryptSecret(enc, admin.encryptionKey)).toBe('JBSWY3DPEHPK3PXP');
    const [iv, tag, body] = enc.split('.');
    const tampered = [iv, tag, Buffer.from('zzzz').toString('base64url') + body].join('.');
    expect(() => decryptSecret(tampered, admin.encryptionKey)).toThrow();
  });
  it('binds tokens to one console', () => {
    const token = signStaffAccessToken({ id: 'abc', email: 'a@voxera.io', name: 'A', roles: ['engineer'] }, admin);
    expect(verifyStaffAccessToken(token, admin).roles).toEqual(['engineer']);
    expect(() => verifyStaffAccessToken(token, ops)).toThrow();
  });
  it('treats superadmin as every role', () => {
    expect(hasAnyRole({ roles: ['superadmin'] }, ['finance'])).toBe(true);
    expect(hasAnyRole({ roles: ['support'] }, ['finance', 'sales'])).toBe(false);
  });
});
