import crypto from 'crypto';

export interface TraceContext {
  traceId: string;
  spanId: string;
  traceFlags: string;
}

/**
 * Generates a random 16-byte (32 hex char) trace ID.
 */
export function generateTraceId(): string {
  return crypto.randomBytes(16).toString('hex');
}

/**
 * Generates a random 8-byte (16 hex char) span ID.
 */
export function generateSpanId(): string {
  return crypto.randomBytes(8).toString('hex');
}

/**
 * Parses a standard W3C `traceparent` header (e.g. `00-4bf92f3577b34da6a3ce929d0e0e4736-00f067aa0ba902b7-01`).
 */
export function parseTraceParent(header?: string | null): TraceContext | null {
  if (!header || typeof header !== 'string') return null;

  const parts = header.trim().split('-');
  if (parts.length !== 4) return null;

  const [version, traceId, spanId, traceFlags] = parts;
  if (version !== '00') return null;
  if (traceId.length !== 32 || traceId === '0'.repeat(32)) return null;
  if (spanId.length !== 16 || spanId === '0'.repeat(16)) return null;

  return { traceId, spanId, traceFlags };
}

/**
 * Formats a TraceContext into a standard W3C `traceparent` header.
 */
export function formatTraceParent(context: TraceContext): string {
  return `00-${context.traceId}-${context.spanId}-${context.traceFlags}`;
}
