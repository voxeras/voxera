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

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('Missing or malformed Authorization header'));
  }

  const token = authHeader.split(' ')[1];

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
      status: user.status,
      platformRole: user.platformRole,
      emailVerified: user.emailVerified,
    };
    req.sessionId = payload.sessionId;

    next();
  } catch (error) {
    next(error);
  }
}
