/**
 * Replaces global fetch with a router keyed by "METHOD /path". Responses use the API's
 * standard `{ success, data }` envelope. Every call is recorded so tests can assert the
 * exact request the client sent. Unmatched requests fail loudly instead of hitting a
 * real server.
 */
export type MockRoute = { status?: number; data?: unknown; error?: { code: string; message: string } };

export interface RecordedCall {
  method: string;
  path: string;
  query: URLSearchParams;
  body: unknown;
  headers: Headers;
}

export function mockApi(routes: Record<string, MockRoute | unknown>) {
  const calls: RecordedCall[] = [];

  const fetchMock = jest.fn(async (input: string | URL, init: RequestInit = {}) => {
    const url = new URL(String(input));
    const method = (init.method || 'GET').toUpperCase();
    const key = `${method} ${url.pathname}`;
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : init.body ?? null;
    calls.push({ method, path: url.pathname, query: url.searchParams, body, headers: new Headers(init.headers) });

    if (!(key in routes)) {
      throw new Error(`Unexpected request in test: ${key}`);
    }
    const raw = routes[key] as MockRoute | unknown;
    // A route spec has a numeric HTTP status or an error; anything else is the response data
    // (which may itself have a `status` field, e.g. a subscription's "active").
    const spec = raw as MockRoute;
    const isSpec = Boolean(raw && typeof raw === 'object' && (typeof spec.status === 'number' || 'error' in (raw as object)));
    const route: MockRoute = isSpec ? spec : { data: raw };
    const status = route.status ?? 200;
    const payload = status >= 400 ? { success: false, error: route.error } : { success: true, data: route.data };
    return new Response(JSON.stringify(payload), { status, headers: { 'content-type': 'application/json' } });
  });

  (global as any).fetch = fetchMock;
  return { calls, fetchMock };
}

export const forbidden = (message = 'This feature is not included in your plan. Upgrade to use it.'): MockRoute => ({
  status: 403,
  error: { code: 'plan_feature', message },
});
