import { useAuthStore } from '../lib/auth/auth-store';

describe('Auth Store', () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      accessToken: null,
      status: 'idle',
      isInitialized: false,
    });
  });

  it('updates state on successful login', () => {
    const mockUser = {
      _id: 'user-1',
      email: 'alex@example.com',
      firstName: 'Alex',
      lastName: 'Morgan',
      emailVerified: true,
      passwordHash: null,
      avatar: null,
      timezone: 'UTC',
      locale: 'en',
      status: 'active',
      lastLoginAt: new Date(),
      mfaEnabled: false,
      mfaSecret: null,
      platformRole: 'user',
      notificationPreferences: { email: true, inApp: true, push: false },
      createdAt: new Date(),
      updatedAt: new Date(),
      deletedAt: null,
    } as any;

    useAuthStore.getState().login(mockUser, 'test_jwt_access_token');

    const state = useAuthStore.getState();
    expect(state.status).toBe('authenticated');
    expect(state.accessToken).toBe('test_jwt_access_token');
    expect(state.user?.email).toBe('alex@example.com');
  });

  it('does not log out on bootstrap when a valid access token is already present', async () => {
    const mockUser = {
      _id: 'user-1',
      email: 'alex@example.com',
      firstName: 'Alex',
      lastName: 'Morgan',
    } as any;

    useAuthStore.getState().login(mockUser, 'header.eyJleHAiOjk5OTk5OTk5OTl9.sig');

    global.fetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: false }),
    }) as any;

    const restored = await useAuthStore.getState().bootstrap();
    expect(restored).toBe(true);
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().user?.email).toBe('alex@example.com');
    expect(global.fetch).not.toHaveBeenCalled();
  });

  it('clears state on logout', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ success: true }),
    } as any);

    useAuthStore.setState({
      user: { _id: 'user-1' } as any,
      accessToken: 'token_123',
      status: 'authenticated',
      isInitialized: true,
    });

    await useAuthStore.getState().logout();

    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.accessToken).toBeNull();
    expect(state.status).toBe('unauthenticated');
  });
});
