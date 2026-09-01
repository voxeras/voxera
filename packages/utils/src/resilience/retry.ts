export interface RetryOptions {
  maxAttempts?: number;        // Maximum total attempts (default: 3)
  baseDelayMs?: number;        // Initial delay in ms (default: 500)
  maxDelayMs?: number;         // Maximum delay ceiling in ms (default: 10000)
  retryableErrors?: (error: unknown) => boolean;
  onRetry?: (error: unknown, attempt: number, delayMs: number) => void;
}

/**
 * Default error classifier:
 * Retries network errors, timeouts, 429 rate limits, and 5xx server errors.
 * Never retries 400 (Bad Request), 401 (Unauthorized), 403 (Forbidden), 404 (Not Found), 422 (Validation).
 */
export function isDefaultRetryable(error: unknown): boolean {
  if (!error) return false;

  if (error instanceof Error) {
    const msg = error.message.toLowerCase();
    if (
      msg.includes('timeout') ||
      msg.includes('econnreset') ||
      msg.includes('econnrefused') ||
      msg.includes('eai_again') ||
      msg.includes('network error') ||
      msg.includes('rate_limited') ||
      msg.includes('429')
    ) {
      return true;
    }
  }

  const statusCode = (error as any)?.statusCode || (error as any)?.status;
  if (typeof statusCode === 'number') {
    // 429 Too Many Requests, or 500+ Server Errors
    if (statusCode === 429 || (statusCode >= 500 && statusCode <= 599)) {
      return true;
    }
    // Explicit client errors should never be retried
    if (statusCode >= 400 && statusCode < 500) {
      return false;
    }
  }

  return false;
}

/**
 * Calculates exponential backoff with full jitter.
 */
export function calculateBackoff(attempt: number, baseDelayMs: number, maxDelayMs: number): number {
  const exponential = baseDelayMs * Math.pow(2, attempt - 1);
  const capped = Math.min(maxDelayMs, exponential);
  // Full jitter: random between 0 and capped
  return Math.floor(Math.random() * capped);
}

/**
 * Extracts delay from a Retry-After header (in seconds or HTTP date string).
 */
export function parseRetryAfter(header?: string | null): number | null {
  if (!header) return null;

  // Try parsing as integer seconds
  const seconds = parseInt(header, 10);
  if (!isNaN(seconds) && seconds >= 0) {
    return seconds * 1000;
  }

  // Try parsing as HTTP Date
  const date = Date.parse(header);
  if (!isNaN(date)) {
    return Math.max(0, date - Date.now());
  }

  return null;
}

/**
 * Executes a function with automatic retry policy.
 */
export async function withRetry<T>(fn: () => Promise<T>, options: RetryOptions = {}): Promise<T> {
  const maxAttempts = options.maxAttempts ?? 3;
  const baseDelayMs = options.baseDelayMs ?? 500;
  const maxDelayMs = options.maxDelayMs ?? 10000;
  const isRetryable = options.retryableErrors ?? isDefaultRetryable;

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;

      if (attempt >= maxAttempts || !isRetryable(error)) {
        throw error;
      }

      // Check if error contains Retry-After header
      const retryAfterHeader = (error as any)?.headers?.['retry-after'] || (error as any)?.response?.headers?.get?.('retry-after');
      const retryAfterMs = parseRetryAfter(retryAfterHeader);

      const delayMs = retryAfterMs ?? calculateBackoff(attempt, baseDelayMs, maxDelayMs);

      options.onRetry?.(error, attempt, delayMs);

      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }

  throw lastError;
}
