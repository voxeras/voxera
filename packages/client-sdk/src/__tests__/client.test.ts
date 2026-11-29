import { VoxeraClient } from '../client';
import { MemoryTokenStorage } from '../storage';

type FetchCall = { url: string; init: RequestInit };

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  } as Response;
}

function authHeader(init: RequestInit): string | undefined {
  return (init.headers as Record<string, string> | undefined)?.['Authorization'];
}

describe('VoxeraClient token refresh', () => {
  const baseUrl = 'https://api.test';
  let calls: FetchCall[];
  let storage: MemoryTokenStorage;
  let onUnauthorized: jest.Mock;
  let client: VoxeraClient;

  beforeEach(async () => {
    calls = [];
    storage = new MemoryTokenStorage();
    await storage.setAccessToken('old-access');
    await storage.setRefreshToken('old-refresh');
    onUnauthorized = jest.fn();
    client = new VoxeraClient({ baseUrl, storage, onUnauthorized });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  /** Routes fetch calls: refresh endpoint via `refresh`, everything else via `api`. */
  function mockFetch(handlers: {
    refresh: () => Response | Promise<Response>;
    api: (init: RequestInit) => Response;
  }) {
    jest.spyOn(global, 'fetch').mockImplementation(async (input, init = {}) => {
      const url = String(input);
      calls.push({ url, init });
      if (url === `${baseUrl}/api/v1/auth/refresh`) return handlers.refresh();
      return handlers.api(init);
    });
  }

  const refreshCalls = () => calls.filter((c) => c.url.endsWith('/api/v1/auth/refresh'));

  it('refreshes the token and retries the original request once', async () => {
    mockFetch({
      refresh: () =>
        jsonResponse(200, { data: { accessToken: 'new-access', refreshToken: 'new-refresh' } }),
      api: (init) =>
        authHeader(init) === 'Bearer new-access'
          ? jsonResponse(200, { data: [{ id: 'org-1' }] })
          : jsonResponse(401, { error: { message: 'Token expired' } }),
    });

    await expect(client.getOrganizations()).resolves.toEqual([{ id: 'org-1' }]);

    expect(refreshCalls()).toHaveLength(1);
    const refreshInit = refreshCalls()[0].init;
    expect(JSON.parse(refreshInit.body as string)).toEqual({ refreshToken: 'old-refresh' });
    expect((refreshInit.headers as Record<string, string>)['X-Refresh-Token-Transport']).toBe('body');
    expect(calls).toHaveLength(3);
    expect(await storage.getAccessToken()).toBe('new-access');
    expect(await storage.getRefreshToken()).toBe('new-refresh');
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('calls onUnauthorized when the refresh fails', async () => {
    mockFetch({
      refresh: () => jsonResponse(401, { error: { message: 'Invalid refresh token' } }),
      api: () => jsonResponse(401, { error: { message: 'Token expired' } }),
    });

    await expect(client.getOrganizations()).rejects.toThrow('Token expired');

    expect(refreshCalls()).toHaveLength(1);
    expect(calls).toHaveLength(2); // original + refresh, no retry
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('calls onUnauthorized without refreshing when no refresh token is stored', async () => {
    await storage.clear();
    await storage.setAccessToken('old-access');
    mockFetch({
      refresh: () => jsonResponse(200, { data: { accessToken: 'unused' } }),
      api: () => jsonResponse(401, { error: { message: 'Token expired' } }),
    });

    await expect(client.getOrganizations()).rejects.toThrow('Token expired');

    expect(refreshCalls()).toHaveLength(0);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('shares one refresh between concurrent 401s', async () => {
    let resolveRefresh!: (r: Response) => void;
    mockFetch({
      refresh: () => new Promise<Response>((resolve) => (resolveRefresh = resolve)),
      api: (init) =>
        authHeader(init) === 'Bearer new-access'
          ? jsonResponse(200, { data: [] })
          : jsonResponse(401, { error: { message: 'Token expired' } }),
    });

    const pending = Promise.all([
      client.getOrganizations(),
      client.getWorkspaces(),
      client.getQueue(),
    ]);
    // Let all three requests receive their 401 and join the refresh.
    await new Promise((r) => setTimeout(r, 0));
    resolveRefresh(jsonResponse(200, { data: { accessToken: 'new-access', refreshToken: 'new-refresh' } }));

    await expect(pending).resolves.toEqual([[], [], []]);
    expect(refreshCalls()).toHaveLength(1);
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('never refreshes or retries a failed login', async () => {
    mockFetch({
      refresh: () => jsonResponse(200, { data: { accessToken: 'unused' } }),
      api: () => jsonResponse(401, { error: { message: 'Invalid credentials' } }),
    });

    await expect(client.login('a@b.c', 'wrong')).rejects.toThrow('Invalid credentials');

    expect(refreshCalls()).toHaveLength(0);
    expect(calls).toHaveLength(1);
  });

  it('stores the refresh token returned by login', async () => {
    await storage.clear();
    mockFetch({
      refresh: () => jsonResponse(500, {}),
      api: () =>
        jsonResponse(200, { data: { accessToken: 'a1', refreshToken: 'r1', user: { id: 'u1' } } }),
    });

    await client.login('a@b.c', 'pw');

    expect((calls[0].init.headers as Record<string, string>)['X-Refresh-Token-Transport']).toBe('body');
    expect(await storage.getAccessToken()).toBe('a1');
    expect(await storage.getRefreshToken()).toBe('r1');
  });
});
