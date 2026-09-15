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
