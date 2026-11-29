import { Router, type Request, type Response, type CookieOptions } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { StaffUserModel, type StaffRole, type IStaffUserDocument } from '@voxera/db/models/staff-user.model';
import { StaffSessionModel } from '@voxera/db/models/staff-session.model';
import type { StaffAuthConfig } from './config';
import { decryptSecret, encryptSecret, generateTotpSecret, matchTotpStep, otpauthUrl, randomToken, sha256 } from './crypto';
import rateLimit from 'express-rate-limit';
import { signStaffAccessToken } from './tokens';
import { forbidden, ok, route, unauthorized, HttpError } from './http';
import { hasAnyRole, requireStaff } from './middleware';
import { recordStaffAction } from './audit';

export const REFRESH_COOKIE = 'vx_staff_rt';
const MAX_FAILED_LOGINS = 5;
const LOCK_MINUTES = 15;

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1).max(200),
  totpCode: z.string().max(12).optional(),
});

export function publicStaff(user: IStaffUserDocument) {
  return { id: String(user._id), email: user.email, name: user.name, roles: user.roles, totpEnabled: user.totpEnabled };
}

const BAD_LOGIN = 'Email, password or code is incorrect';
// Compared against when the email is unknown, so both paths take the same time.
const TIMING_DUMMY_HASH = bcrypt.hashSync('timing-equaliser', 12);

/**
 * Sign-in routes for one console. `allowedRoles` decides who may enter it
 * (superadmin always may). Mount at /api/auth.
 */
export function createStaffAuthRouter(config: StaffAuthConfig, allowedRoles: readonly StaffRole[]): Router {
  const router = Router();
  const cookieOptions: CookieOptions = {
    httpOnly: true,
    secure: config.production,
    sameSite: 'strict',
    path: '/api/auth',
    maxAge: config.refreshTokenTtlSeconds * 1000,
  };

  async function issueSession(req: Request, res: Response, user: IStaffUserDocument) {
    const refreshToken = randomToken();
    await StaffSessionModel.create({
      staffUserId: user._id,
      console: config.console,
      refreshTokenHash: sha256(refreshToken),
      ip: req.ip,
      userAgent: req.headers['user-agent']?.slice(0, 300),
      expiresAt: new Date(Date.now() + config.refreshTokenTtlSeconds * 1000),
    });
    res.cookie(REFRESH_COOKIE, refreshToken, cookieOptions);
    const staff = publicStaff(user);
    return { step: 'done' as const, accessToken: signStaffAccessToken(staff, config), staff };
  }

  async function failLogin(user: IStaffUserDocument | null): Promise<never> {
    if (user) {
      const failed = user.failedLoginCount + 1;
      await StaffUserModel.updateOne(
        { _id: user._id },
        failed >= MAX_FAILED_LOGINS
          ? { failedLoginCount: 0, lockedUntil: new Date(Date.now() + LOCK_MINUTES * 60_000) }
          : { failedLoginCount: failed }
      );
    }
    throw unauthorized(BAD_LOGIN);
  }

  // Only sign-in attempts are throttled; refresh and /me run on every page load.
  const loginLimiter = rateLimit({ windowMs: 15 * 60_000, limit: 20, standardHeaders: true, legacyHeaders: false });

  router.post(
    '/login',
    loginLimiter,
    route(async (req, res) => {
      const body = loginSchema.parse(req.body);
      const user = await StaffUserModel.findOne({ email: body.email.toLowerCase() }).select('+passwordHash +totpSecretEncrypted +totpLastStep');

      if (user?.lockedUntil && user.lockedUntil > new Date()) {
        throw new HttpError(429, 'LOCKED', `Too many attempts. Try again after ${user.lockedUntil.toISOString()}.`);
      }
      if (!user) {
        await bcrypt.compare(body.password, TIMING_DUMMY_HASH);
        return failLogin(null);
      }
      if (user.status !== 'active' || !(await bcrypt.compare(body.password, user.passwordHash))) {
        return failLogin(user);
      }
      if (!hasAnyRole(user, allowedRoles)) throw forbidden(`Your staff role cannot use the ${config.console} console`);

      let totpStep: number | undefined;
      const checkCode = (secret: string, code: string) => {
        const step = matchTotpStep(secret, code);
        // Refuse a code from a step we already accepted: it was seen, so it may be replayed.
        if (step === null || (user.totpLastStep !== undefined && step <= user.totpLastStep)) return false;
        totpStep = step;
        return true;
      };

      if (config.require2fa) {
        if (!user.totpEnabled) {
          // First sign-in: enrol an authenticator. The secret is only shown while 2FA is off,
          // and a superadmin resetting 2FA is the only way back into this state.
          let secret: string;
          if (user.totpSecretEncrypted) {
            secret = decryptSecret(user.totpSecretEncrypted, config.encryptionKey);
          } else {
            secret = generateTotpSecret();
            await StaffUserModel.updateOne({ _id: user._id }, { totpSecretEncrypted: encryptSecret(secret, config.encryptionKey) });
          }
          if (!body.totpCode) {
            return ok(res, { step: 'enroll', secret, otpauthUrl: otpauthUrl(secret, user.email, 'Voxera Staff') });
          }
          if (!checkCode(secret, body.totpCode)) return failLogin(user);
          user.totpEnabled = true;
          await StaffUserModel.updateOne({ _id: user._id }, { totpEnabled: true });
        } else {
          if (!body.totpCode) return ok(res, { step: 'totp' });
          const secret = decryptSecret(user.totpSecretEncrypted!, config.encryptionKey);
          if (!checkCode(secret, body.totpCode)) return failLogin(user);
        }
      }

      await StaffUserModel.updateOne(
        { _id: user._id },
        { failedLoginCount: 0, $unset: { lockedUntil: 1 }, lastLoginAt: new Date(), lastLoginIp: req.ip, ...(totpStep !== undefined ? { totpLastStep: totpStep } : {}) }
      );
      const result = await issueSession(req, res, user);
      req.staff = { ...result.staff, console: config.console };
      await recordStaffAction(req, config.console, { action: 'staff.login' });
      ok(res, result);
    })
  );

  router.post(
    '/refresh',
    route(async (req, res) => {
      const token = req.cookies?.[REFRESH_COOKIE];
      if (!token) throw unauthorized();
      const session = await StaffSessionModel.findOne({ refreshTokenHash: sha256(token), console: config.console });
      if (!session || session.revokedAt || session.expiresAt < new Date()) throw unauthorized();
      const user = await StaffUserModel.findById(session.staffUserId);
      if (!user || user.status !== 'active' || !hasAnyRole(user, allowedRoles)) {
        await StaffSessionModel.updateOne({ _id: session._id }, { revokedAt: new Date() });
        throw unauthorized();
      }
      // Rotate: the old refresh token stops working.
      await StaffSessionModel.updateOne({ _id: session._id }, { revokedAt: new Date() });
      ok(res, await issueSession(req, res, user));
    })
  );

  router.post(
    '/logout',
    route(async (req, res) => {
      const token = req.cookies?.[REFRESH_COOKIE];
      if (token) await StaffSessionModel.updateOne({ refreshTokenHash: sha256(token) }, { revokedAt: new Date() });
      res.clearCookie(REFRESH_COOKIE, { ...cookieOptions, maxAge: undefined });
      ok(res, { signedOut: true });
    })
  );

  router.get(
    '/me',
    requireStaff(config),
    route(async (req, res) => {
      const user = await StaffUserModel.findById(req.staff!.id);
      if (!user || user.status !== 'active') throw unauthorized();
      ok(res, publicStaff(user));
    })
  );

  return router;
}

export async function hashStaffPassword(password: string): Promise<string> {
  if (password.length < 12) throw new Error('Staff passwords must be at least 12 characters');
  return bcrypt.hash(password, 12);
}
