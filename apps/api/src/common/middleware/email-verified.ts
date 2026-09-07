import { Request, Response, NextFunction } from 'express';
import { ForbiddenError } from '../errors/forbidden-error';
import { UnauthorizedError } from '../errors/unauthorized-error';

/**
 * Middleware enforcing that the authenticated user has verified their email address.
 * Required for sensitive tenant operations (e.g. creating organizations, accepting invites).
 */
export function requireVerifiedEmail(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    return next(new UnauthorizedError('Authentication required'));
  }

  if (process.env.ENFORCE_EMAIL_VERIFICATION === 'true' && !req.user.emailVerified) {
    return next(
      new ForbiddenError('Email address must be verified to perform this action')
    );
  }

  next();
}
