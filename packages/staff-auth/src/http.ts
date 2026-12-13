import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';

export class HttpError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
  }
}

export const badRequest = (message: string, details?: unknown) => new HttpError(400, 'BAD_REQUEST', message, details);
export const unauthorized = (message = 'Sign in again to continue') => new HttpError(401, 'UNAUTHORIZED', message);
export const forbidden = (message = 'Your staff role does not allow this') => new HttpError(403, 'FORBIDDEN', message);
export const notFound = (message = 'Not found') => new HttpError(404, 'NOT_FOUND', message);

export function ok<T>(res: Response, data: T, status = 200): void {
  res.status(status).json({ success: true, data });
}

/** Wraps an async handler so rejections reach the error handler. */
export function route(handler: (req: Request, res: Response) => Promise<unknown>) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res).catch(next);
  };
}

type Log = { warn: (obj: unknown, msg?: string) => void; error: (obj: unknown, msg?: string) => void };

/**
 * `onServerError` is called for every 5xx (for example to send it to the error tracker);
 * it must not throw.
 */
export function consoleErrorHandler(log: Log, onServerError?: (err: unknown, req: Request) => void) {
  return (err: unknown, req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof HttpError) {
      if (err.statusCode >= 500) {
        log.error({ err, path: req.path }, err.message);
        onServerError?.(err, req);
      }
      res.status(err.statusCode).json({ success: false, error: { code: err.code, message: err.message, details: err.details } });
      return;
    }
    if (err instanceof ZodError) {
      res.status(400).json({ success: false, error: { code: 'VALIDATION_ERROR', message: 'Invalid input', details: err.issues } });
      return;
    }
    log.error({ err, path: req.path }, 'Unhandled console error');
    onServerError?.(err, req);
    res.status(500).json({ success: false, error: { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side' } });
  };
}
