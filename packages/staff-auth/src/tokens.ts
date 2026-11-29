import jwt from 'jsonwebtoken';
import type { StaffRole } from '@voxera/db/models/staff-user.model';
import type { StaffAuthConfig, ConsoleName } from './config';

export interface StaffPrincipal {
  id: string;
  email: string;
  name: string;
  roles: StaffRole[];
  console: ConsoleName;
}

const audience = (c: ConsoleName) => `voxera-${c}`;
const ISSUER = 'voxera-staff';

export function signStaffAccessToken(staff: Omit<StaffPrincipal, 'console'>, config: StaffAuthConfig): string {
  return jwt.sign({ email: staff.email, name: staff.name, roles: staff.roles }, config.jwtSecret, {
    subject: staff.id,
    audience: audience(config.console),
    issuer: ISSUER,
    expiresIn: config.accessTokenTtlSeconds,
    algorithm: 'HS256',
  });
}

/** Throws unless the token was issued for this exact console. */
export function verifyStaffAccessToken(token: string, config: StaffAuthConfig): StaffPrincipal {
  const payload = jwt.verify(token, config.jwtSecret, {
    audience: audience(config.console),
    issuer: ISSUER,
    algorithms: ['HS256'],
  }) as jwt.JwtPayload & { email: string; name: string; roles: StaffRole[] };
  return { id: String(payload.sub), email: payload.email, name: payload.name, roles: payload.roles || [], console: config.console };
}
