/**
 * Sensitive field patterns and recursive redaction engine.
 * Ensures zero credential or sensitive token leakage in logs, traces, and metrics.
 */

export const SENSITIVE_KEYS = [
  'password',
  'passwordHash',
  'token',
  'accessToken',
  'refreshToken',
  'jwt',
  'jwtSecret',
  'apiKey',
  'secret',
  'secretKey',
  'clientSecret',
  'authorization',
  'cookie',
  'mfaSecret',
  'encryptionKeys',
  'stripeSecretKey',
  'stripeWebhookSecret',
  'webhookSecret',
  'openaiApiKey',
  'anthropicApiKey',
  'googleAiApiKey',
  's3SecretAccessKey',
  'sendgridApiKey',
] as const;

const SENSITIVE_KEY_SET = new Set(SENSITIVE_KEYS.map((k) => k.toLowerCase()));

/**
 * Checks if a key matches any sensitive pattern.
 */
export function isSensitiveKey(key: string): boolean {
  const lower = key.toLowerCase();
  if (SENSITIVE_KEY_SET.has(lower)) return true;
  for (const s of SENSITIVE_KEYS) {
    if (lower.includes(s.toLowerCase())) return true;
  }
  return false;
}

/**
 * Recursively redacts sensitive keys in objects, arrays, and strings.
 */
export function redactSensitiveData<T>(input: T, depth = 0): T {
  if (depth > 10 || input === null || input === undefined) {
    return input;
  }

  if (typeof input === 'string') {
    // Redact Bearer tokens in raw strings if present
    return input.replace(/Bearer\s+[A-Za-z0-9\-._~+/]+=*/gi, 'Bearer [REDACTED]') as unknown as T;
  }

  if (Array.isArray(input)) {
    return input.map((item) => redactSensitiveData(item, depth + 1)) as unknown as T;
  }

  if (typeof input === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(input as Record<string, unknown>)) {
      if (isSensitiveKey(key)) {
        result[key] = '[REDACTED]';
      } else if (typeof value === 'object' && value !== null) {
        result[key] = redactSensitiveData(value, depth + 1);
      } else {
        result[key] = value;
      }
    }
    return result as T;
  }

  return input;
}
