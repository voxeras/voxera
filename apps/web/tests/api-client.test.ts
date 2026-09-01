import { ApiClientError } from '../lib/api/errors';
import { apiClient } from '../lib/api/client';

describe('ApiClient & Error Handling', () => {
  const originalFetch = global.fetch;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('successfully makes a GET request and returns wrapped data', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true, data: { id: 'test-1', name: 'Acme Corp' } }),
    } as any);

    const result = await apiClient.get<{ id: string; name: string }>('/api/v1/organizations/test-1');
    expect(result).toEqual({ id: 'test-1', name: 'Acme Corp' });
    expect(global.fetch).toHaveBeenCalledTimes(1);
  });

  it('normalizes HTTP 404 error into ApiClientError', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 404,
      headers: new Headers({ 'content-type': 'application/json', 'x-request-id': 'req-123' }),
      json: async () => ({
        success: false,
        error: { code: 'NOT_FOUND', message: 'Organization not found', requestId: 'req-123' },
      }),
    } as any);

    await expect(apiClient.get('/api/v1/organizations/missing')).rejects.toThrow(ApiClientError);

    try {
      await apiClient.get('/api/v1/organizations/missing');
    } catch (err: any) {
      expect(err).toBeInstanceOf(ApiClientError);
      expect(err.statusCode).toBe(404);
      expect(err.code).toBe('NOT_FOUND');
      expect(err.isNotFound()).toBe(true);
      expect(err.requestId).toBe('req-123');
    }
  });

  it('injects tenant context headers and authorization header', async () => {
    let capturedHeaders: Headers | null = null;

    global.fetch = jest.fn().mockImplementation((_url: string, init: RequestInit) => {
      capturedHeaders = init.headers as Headers;
      return Promise.resolve({
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: true, data: [] }),
      });
    });

    apiClient.configure({
      getAccessToken: () => 'valid_token_123',
      getTenantContext: () => ({ organizationId: 'org_abc', workspaceId: 'ws_xyz' }),
    });

    await apiClient.get('/api/v1/content');

    expect(capturedHeaders).not.toBeNull();
    expect(capturedHeaders!.get('Authorization')).toBe('Bearer valid_token_123');
    expect(capturedHeaders!.get('x-organization-id')).toBe('org_abc');
    expect(capturedHeaders!.get('x-workspace-id')).toBe('ws_xyz');
    expect(capturedHeaders!.has('x-request-id')).toBe(true);
  });

  it('handles concurrent 401 responses with a single refresh call and retries pending requests', async () => {
    let refreshCalls = 0;
    let token = 'initial_token';

    global.fetch = jest.fn().mockImplementation((url: string, init: RequestInit) => {
      const urlStr = url.toString();

      if (urlStr.includes('/api/v1/auth/refresh')) {
        refreshCalls++;
        token = 'refreshed_token_456';
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ success: true, data: { accessToken: token } }),
        });
      }

      // Check Authorization header
      const authHeader = (init.headers as Headers).get('Authorization');
      if (authHeader === 'Bearer refreshed_token_456') {
        return Promise.resolve({
          ok: true,
          status: 200,
          headers: new Headers({ 'content-type': 'application/json' }),
          json: async () => ({ success: true, data: { result: 'ok', forUrl: urlStr } }),
        });
      }

      // Return 401 for initial token
      return Promise.resolve({
        ok: false,
        status: 401,
        headers: new Headers({ 'content-type': 'application/json' }),
        json: async () => ({ success: false, error: { code: 'UNAUTHORIZED', message: 'Token expired' } }),
      });
    });

    apiClient.configure({
      getAccessToken: () => token,
      setAccessToken: (t) => {
        token = t || '';
      },
    });

    // Fire 3 simultaneous requests that all receive 401
    const [res1, res2, res3] = await Promise.all([
      apiClient.get('/api/v1/content'),
      apiClient.get('/api/v1/media'),
      apiClient.get('/api/v1/social/accounts'),
    ]);

    expect(res1).toEqual({ result: 'ok', forUrl: expect.stringContaining('/api/v1/content') });
    expect(res2).toEqual({ result: 'ok', forUrl: expect.stringContaining('/api/v1/media') });
    expect(res3).toEqual({ result: 'ok', forUrl: expect.stringContaining('/api/v1/social/accounts') });

    // Ensure EXACTLY 1 refresh call was made across all 3 concurrent requests
    expect(refreshCalls).toBe(1);
  });
});
