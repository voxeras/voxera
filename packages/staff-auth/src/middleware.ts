import type { Request, Response, NextFunction } from 'express';
import { StaffUserModel, type StaffRole } from '@voxera/db/models/staff-user.model';
import type { StaffAuthConfig } from './config';
import { verifyStaffAccessToken, type StaffPrincipal } from './tokens';
import { forbidden, unauthorized } from './http';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      staff?: StaffPrincipal;
    }
  }
}

export function hasAnyRole(staff: Pick<StaffPrincipal, 'roles'>, roles: readonly StaffRole[]): boolean {
  return staff.roles.includes('superadmin') || roles.some((r) => staff.roles.includes(r));
}

/**
 * Verifies the bearer token for this console, then re-reads the staff account so
 * disabling someone or changing their roles takes effect on their next request,
 * not when their token expires. If given, requires one of `roles`.
 */
export function requireStaff(config: StaffAuthConfig, roles?: readonly StaffRole[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return next(unauthorized());
    let principal;
    try {
      principal = verifyStaffAccessToken(token, config);
    } catch {
      return next(unauthorized());
    }
    try {
      const account = await StaffUserModel.findById(principal.id).select('status roles').lean();
      if (!account || account.status !== 'active') return next(unauthorized());
      req.staff = { ...principal, roles: account.roles };
    } catch (err) {
      return next(err);
    }
    if (roles && !hasAnyRole(req.staff, roles)) return next(forbidden());
    next();
  };
}

/** Role check for a single route, after requireStaff. */
export function requireRole(...roles: StaffRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.staff) return next(unauthorized());
    if (!hasAnyRole(req.staff, roles)) return next(forbidden());
    next();
  };
}
