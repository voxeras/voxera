export class ConsoleApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string, public readonly details?: unknown) {
    super(message);
  }
}

let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
let onSignedOut: (() => void) | null = null;

export function setAccessToken(token: string | null) {
  accessToken = token;
}

export function onSessionExpired(handler: () => void) {
  onSignedOut = handler;
}

async function parse<T>(res: Response, whole = false): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.success) {
    const err = body?.error;
    throw new ConsoleApiError(res.status, err?.code || "HTTP_ERROR", err?.message || `Request failed (${res.status})`, err?.details);
  }
  return (whole ? { data: body.data, meta: body.meta } : body.data) as T;
}

/** Swaps the httpOnly refresh cookie for a new access token. Shared by concurrent callers. */
export function refreshSession(): Promise<boolean> {
  refreshing ??= fetch('/api/auth/refresh', { method: 'POST', credentials: 'same-origin' })
    .then((r) => parse<{ accessToken: string }>(r))
    .then((data) => {
      accessToken = data.accessToken;
      return true;
    })
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function request<T>(method: string, path: string, body?: unknown, retried = false, whole = false): Promise<T> {
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      credentials: 'same-origin',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ConsoleApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
  }
  if (res.status === 401 && !retried && !path.startsWith('/api/auth/')) {
    if (await refreshSession()) return request<T>(method, path, body, true, whole);
    accessToken = null;
    onSignedOut?.();
  }
  return parse<T>(res, whole);
}

export const api = {
  get: <T>(path: string) => request<T>("GET", path),
  /** GET that keeps the response meta (pagination). */
  getPage: <T>(path: string) => request<{ data: T[]; meta: { page: number; limit: number; total: number; pages: number } & Record<string, unknown> }>("GET", path, undefined, false, true),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  delete: <T>(path: string) => request<T>('DELETE', path),
  /** GETs a file (CSV, PDF) with the session's token and saves it under `filename`. */
  async download(path: string, filename: string, retried = false): Promise<void> {
    let res: Response;
    try {
      res = await fetch(path, { credentials: 'same-origin', headers: accessToken ? { Authorization: `Bearer ${accessToken}` } : {} });
    } catch {
      throw new ConsoleApiError(0, 'NETWORK', 'Could not reach the server. Check your connection and try again.');
    }
    if (res.status === 401 && !retried && (await refreshSession())) return api.download(path, filename, true);
    if (!res.ok) await parse(res, false);
    const url = URL.createObjectURL(await res.blob());
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },
};

export function qs(params: Record<string, string | number | undefined | null>): string {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : '';
}
