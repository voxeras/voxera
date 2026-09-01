import { redactSensitiveData } from './redaction';

export interface SerializedError {
  type: string;
  message: string;
  stack?: string;
  code?: string;
  statusCode?: number;
  isOperational?: boolean;
}

export function serializeError(error: unknown): SerializedError {
  if (error instanceof Error) {
    return {
      type: error.name || 'Error',
      message: error.message,
      stack: process.env.NODE_ENV === 'production' ? undefined : error.stack,
      code: (error as any).code,
      statusCode: (error as any).statusCode,
      isOperational: (error as any).isOperational,
    };
  }

  return {
    type: 'UnknownError',
    message: typeof error === 'string' ? error : 'An unexpected error occurred',
  };
}

export function serializeRequest(req: any): Record<string, unknown> {
  if (!req) return {};
  return {
    id: req.id || req.requestId,
    method: req.method,
    url: req.url,
    path: req.path,
    query: redactSensitiveData(req.query),
    params: redactSensitiveData(req.params),
    headers: redactSensitiveData(req.headers),
    remoteAddress: req.ip || req.connection?.remoteAddress,
  };
}

export function serializeResponse(res: any): Record<string, unknown> {
  if (!res) return {};
  return {
    statusCode: res.statusCode,
    headers: redactSensitiveData(res.getHeaders?.() || {}),
  };
}
