import { Request, Response, NextFunction } from 'express';
import { tokenService } from '../token.service';
import { UserModel } from '../../../database/models/user.model';
import { UnauthorizedError } from '../../../common/errors/unauthorized-error';
import { ForbiddenError } from '../../../common/errors/forbidden-error';

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const authHeader = req.headers.authorization;
  let token: string | undefined;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    token = authHeader.split(' ')[1];
  } else if (req.query?.token && typeof req.query.token === 'string') {
    token = req.query.token;
  } else if (req.query?.access_token && typeof req.query.access_token === 'string') {
    token = req.query.access_token;
  }

  if (!token) {
    return next(new UnauthorizedError('Missing or malformed Authorization header'));
  }

  try {
    const payload = tokenService.verifyAccessToken(token);
    const user = await UserModel.findById(payload.sub);

    if (!user || user.deletedAt) {
      return next(new UnauthorizedError('User account not found'));
    }

    if (user.status !== 'active') {
      return next(new ForbiddenError(`User account is ${user.status}`));
    }

    req.user = {
      id: user._id.toString(),
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      avatar: user.avatar,
      status: user.status,
      platformRole: user.platformRole,
      emailVerified: user.emailVerified,
      onboardingCompleted: user.onboardingCompleted ?? false,
      onboardingStep: user.onboardingStep ?? 1,
      onboardingMetadata: user.onboardingMetadata,
      checklistDismissed: user.checklistDismissed ?? false,
      locale: user.locale || 'en',
      timezone: user.timezone || 'UTC',
      theme: user.theme || 'system',
      density: user.density || 'comfortable',
    };
    req.sessionId = payload.sessionId;

    next();
  } catch (error) {
    next(error);
  }
}
