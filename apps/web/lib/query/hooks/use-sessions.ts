import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi } from '../../api/auth';
import { useAuthStore } from '../../auth/auth-store';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useSessions() {
  const { status } = useAuthStore();
  const isAuthenticated = status === 'authenticated';

  return useQuery({
    queryKey: queryKeys.auth.sessions,
    queryFn: () => authApi.getSessions(),
    enabled: isAuthenticated,
  });
}

export function useRevokeSession() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (sessionId: string) => authApi.revokeSession(sessionId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.sessions });
    },
  });
}

export function useRevokeAllSessions() {
  const queryClient = useQueryClient();
  const { logout } = useAuthStore();
  const { resetTenantState } = useTenantStore();

  return useMutation({
    mutationFn: () => authApi.revokeAllSessions(),
    onSuccess: () => {
      queryClient.clear();
      resetTenantState();
      logout();
      if (typeof window !== 'undefined') {
        window.location.href = '/login';
      }
    },
  });
}
