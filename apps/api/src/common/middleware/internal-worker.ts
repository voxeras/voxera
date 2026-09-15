import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { UnauthorizedError } from '../errors/unauthorized-error';
import { config } from '../../config/index';

export function requireInternalWorker(req: Request, _res: Response, next: NextFunction): void {
  const expected = config.internalWorkerSecret;
  if (!expected) {
    return next(new UnauthorizedError('Internal worker API is not configured'));
  }

  const provided = String(req.headers['x-internal-worker-secret'] || '');
  const expectedBuf = Buffer.from(expected);
  const providedBuf = Buffer.from(provided);
  const valid =
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!valid) {
    return next(new UnauthorizedError('Invalid worker credentials'));
  }

  next();
}
