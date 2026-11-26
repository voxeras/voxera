import pinoHttp from 'pino-http';
import { logger } from '../utils/logger';

/** Query params that can carry credentials (e.g. EventSource streams can't send headers). */
const SENSITIVE_QUERY_KEYS = new Set(['token', 'access_token', 'refresh_token', 'code', 'state']);

export function redactUrl(url: string | undefined): string | undefined {
  if (!url || !url.includes('?')) return url;
  const [path, query] = url.split('?', 2);
  const params = new URLSearchParams(query);
  for (const key of params.keys()) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) params.set(key, '[REDACTED]');
  }
  return `${path}?${params.toString()}`;
}

function redactQuery(query: unknown): unknown {
  if (!query || typeof query !== 'object') return query;
  const copy: Record<string, unknown> = { ...(query as Record<string, unknown>) };
  for (const key of Object.keys(copy)) {
    if (SENSITIVE_QUERY_KEYS.has(key.toLowerCase())) copy[key] = '[REDACTED]';
  }
  return copy;
}

export const requestLogger = pinoHttp({
  logger,
  genReqId: (req) => req.id,
  customLogLevel: (_req, res, err) => {
    if (res.statusCode >= 400 && res.statusCode < 500) return 'warn';
    if (res.statusCode >= 500 || err) return 'error';
    return 'info';
  },
  serializers: {
    req(req) {
      return {
        method: req.method,
        url: redactUrl(req.url),
        query: redactQuery(req.query),
        remoteAddress: req.remoteAddress,
        id: req.id,
      };
    },
    res(res) {
      return {
        statusCode: res.statusCode,
      };
    },
  },
});
