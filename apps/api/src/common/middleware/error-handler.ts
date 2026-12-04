import { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import mongoose from 'mongoose';
import { AppError } from '../errors/app-error';
import { logger } from '../utils/logger';
import { config } from '../../config/index';
import { errorReporter } from '../utils/error-reporter';

/** Report server-side failures (5xx) to the error tracker, with who and where but no body. */
function report(err: Error, req: Request) {
  void errorReporter.capture(err, {
    request: { method: req.method, url: req.originalUrl?.split('?')[0] },
    user: req.user ? { id: req.user.id } : undefined,
    tags: { requestId: req.id as string | undefined },
  });
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const requestId = req.id;

  if (
    err instanceof AppError ||
    ('statusCode' in err && typeof (err as any).statusCode === 'number') ||
    ('status' in err && typeof (err as any).status === 'number') ||
    ('isOperational' in err && (err as any).isOperational === true)
  ) {
    const operationalErr = err as any;
    const statusCode = operationalErr.statusCode || operationalErr.status || 500;
    const code = operationalErr.code || 'OPERATIONAL_ERROR';
    if (statusCode >= 500) report(err, req);

    if (!operationalErr.isOperational || config.nodeEnv === 'development') {
      logger.error({ err, requestId }, err.message);
    } else {
      logger.warn({ err, requestId }, err.message);
    }

    res.status(statusCode).json({
      success: false,
      error: {
        code,
        message: err.message,
        details: operationalErr.details,
        requestId,
      },
    });
    return;
  }

  if (err instanceof ZodError) {
    logger.warn({ err, requestId }, 'Validation Error');
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: 'Invalid input data',
        details: err.issues,
        requestId,
      },
    });
    return;
  }

  if (err instanceof mongoose.Error.ValidationError) {
    logger.warn({ err, requestId }, 'Mongoose Validation Error');
    res.status(400).json({
      success: false,
      error: {
        code: 'VALIDATION_ERROR',
        message: err.message,
        details: err.errors,
        requestId,
      },
    });
    return;
  }

  // Fallback for unhandled errors
  logger.error({ err, requestId }, 'Unhandled Exception');
  report(err, req);

  const isProduction = config.nodeEnv === 'production';
  res.status(500).json({
    success: false,
    error: {
      code: 'INTERNAL_SERVER_ERROR',
      message: isProduction ? 'Internal Server Error' : err.message,
      details: isProduction ? undefined : err.stack,
      requestId,
    },
  });
}
