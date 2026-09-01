import { apiClient } from '../lib/api/client';
import { authApi } from '../lib/api/auth';
import { useAuthStore } from '../lib/auth/auth-store';

describe('Security & Session Management', () => {
  beforeEach(() => {
    useAuthStore.getState().logout();
    jest.clearAllMocks();
  });

  it('retrieves active sessions list', async () => {
    const mockSessions = [
      {
        id: 's-1',
        userId: 'u-1',
        userAgent: 'Mozilla/5.0...',
        ipAddress: '192.168.1.1',
        deviceInfo: { browser: 'Chrome', os: 'macOS', device: 'Desktop' },
        isActive: true,
        createdAt: new Date(),
        lastUsedAt: new Date(),
      },
    ];

    jest.spyOn(apiClient, 'get').mockResolvedValueOnce(mockSessions as any);

    const sessions = await authApi.getSessions();
    expect(sessions).toHaveLength(1);
    expect(sessions[0].deviceInfo.browser).toBe('Chrome');
    expect(apiClient.get).toHaveBeenCalledWith('/api/v1/auth/sessions');
  });

  it('revokes an individual session', async () => {
    jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      message: 'Session revoked',
    } as any);

    const res = await authApi.revokeSession('s-1');
    expect(res.message).toBe('Session revoked');
    expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/auth/sessions/s-1');
  });

  it('revokes all sessions on logout / security reset', async () => {
    jest.spyOn(apiClient, 'delete').mockResolvedValueOnce({
      message: 'All sessions revoked',
    } as any);

    const res = await authApi.revokeAllSessions();
    expect(res.message).toBe('All sessions revoked');
    expect(apiClient.delete).toHaveBeenCalledWith('/api/v1/auth/sessions');
  });
});
