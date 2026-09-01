import pino, { Logger, LoggerOptions } from 'pino';
import { SENSITIVE_KEYS } from './redaction';
import { serializeError, serializeRequest, serializeResponse } from './serializers';
import { getContext } from './context';

export interface CreateLoggerOptions {
  service: string;
  level?: string;
  isProduction?: boolean;
}

export function createLogger(options: CreateLoggerOptions): Logger {
  const isProduction = options.isProduction ?? process.env.NODE_ENV === 'production';
  const level = options.level || process.env.LOG_LEVEL || (isProduction ? 'info' : 'debug');

  const pinoOptions: LoggerOptions = {
    level,
    base: {
      service: options.service,
      environment: process.env.NODE_ENV || 'development',
    },
    redact: {
      paths: SENSITIVE_KEYS.map((k) => `*.${k}`).concat(
        SENSITIVE_KEYS.map((k) => `req.headers.${k}`)
      ),
      censor: '[REDACTED]',
    },
    serializers: {
      err: serializeError,
      error: serializeError,
      req: serializeRequest,
      res: serializeResponse,
    },
    mixin() {
      const ctx = getContext();
      if (!ctx) return {};
      return {
        requestId: ctx.requestId,
        traceId: ctx.traceId,
        spanId: ctx.spanId,
        userId: ctx.userId,
        organizationId: ctx.organizationId,
        workspaceId: ctx.workspaceId,
        jobId: ctx.jobId,
        queue: ctx.queueName,
      };
    },
    timestamp: pino.stdTimeFunctions.isoTime,
  };

  if (!isProduction && process.env.NODE_ENV !== 'test') {
    return pino(
      pinoOptions,
      pino.transport({
        target: 'pino-pretty',
        options: {
          colorize: true,
          translateTime: 'SYS:standard',
          ignore: 'pid,hostname',
        },
      })
    );
  }

  return pino(pinoOptions);
}
