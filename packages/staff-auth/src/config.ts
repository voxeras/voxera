import { z } from 'zod';

export type ConsoleName = 'admin' | 'ops';

export interface StaffAuthConfig {
  console: ConsoleName;
  jwtSecret: string;
  /** 32-byte key (hex) used to encrypt TOTP secrets at rest. */
  encryptionKey: Buffer;
  require2fa: boolean;
  production: boolean;
  accessTokenTtlSeconds: number;
  refreshTokenTtlSeconds: number;
}

const schema = z.object({
  NODE_ENV: z.string().default('development'),
  STAFF_JWT_SECRET: z.string().min(32, 'STAFF_JWT_SECRET must be at least 32 characters'),
  STAFF_ENCRYPTION_KEY: z.string().regex(/^[0-9a-fA-F]{64}$/, 'STAFF_ENCRYPTION_KEY must be 64 hex characters (32 bytes)'),
  STAFF_REQUIRE_2FA: z.enum(['true', 'false']).default('true'),
  JWT_SECRET: z.string().optional(),
});

/**
 * Reads staff-auth settings and refuses to start when they're unsafe. There is
 * deliberately no fallback secret: a console without its own keys must not boot.
 */
export function loadStaffAuthConfig(consoleName: ConsoleName, env: NodeJS.ProcessEnv = process.env): StaffAuthConfig {
  const parsed = schema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join('; ');
    throw new Error(`Staff auth is not configured: ${problems}`);
  }
  const e = parsed.data;
  if (e.JWT_SECRET && e.JWT_SECRET === e.STAFF_JWT_SECRET) {
    throw new Error('STAFF_JWT_SECRET must differ from the customer JWT_SECRET');
  }
  const production = e.NODE_ENV === 'production';
  const require2fa = e.STAFF_REQUIRE_2FA === 'true';
  if (production && !require2fa) {
    throw new Error('STAFF_REQUIRE_2FA=false is not allowed in production');
  }
  return {
    console: consoleName,
    jwtSecret: e.STAFF_JWT_SECRET,
    encryptionKey: Buffer.from(e.STAFF_ENCRYPTION_KEY, 'hex'),
    require2fa,
    production,
    accessTokenTtlSeconds: 15 * 60,
    refreshTokenTtlSeconds: 12 * 60 * 60,
  };
}
