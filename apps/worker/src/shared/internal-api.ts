export async function callInternalApi<T>(
  path: string,
  options: { apiUrl: string; secret: string; method?: string; body?: unknown }
): Promise<T> {
  const response = await fetch(`${options.apiUrl}${path}`, {
    method: options.method || 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-internal-worker-secret': options.secret,
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });

  const json = (await response.json().catch(() => ({}))) as {
    data?: T;
    error?: { message?: string };
    message?: string;
  };
  if (!response.ok) {
    throw new Error(json?.error?.message || json?.message || `Internal API ${path} failed`);
  }
  return (json.data ?? json) as T;
}

const DEV_WORKER_SECRET = 'dev-internal-worker-secret';

/**
 * The shared secret the API checks on /api/v1/internal calls. The development
 * default is only allowed outside production; a production worker without the
 * real secret must fail loudly, not send a value the API will always reject.
 */
export function internalWorkerSecret(env: NodeJS.ProcessEnv = process.env): string {
  const secret = env.INTERNAL_WORKER_SECRET;
  if (secret) return secret;
  if (env.NODE_ENV === 'production') throw new Error('INTERNAL_WORKER_SECRET is required in production');
  return DEV_WORKER_SECRET;
}
