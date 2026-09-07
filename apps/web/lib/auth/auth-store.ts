import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '@voxera/types';
import { apiClient } from '../api/client';
import { authApi } from '../api/auth';
import { useTenantStore } from '../tenant/tenant-store';
import { queryClient } from '../query/query-client';

export type AuthStatus = 'idle' | 'loading' | 'authenticated' | 'unauthenticated';

interface AuthState {
  user: User | null;
  accessToken: string | null;
  refreshToken: string | null;
  status: AuthStatus;
  isInitialized: boolean;

  setAccessToken: (token: string | null) => void;
  setRefreshToken: (token: string | null) => void;
  setTokens: (accessToken: string | null, refreshToken?: string | null) => void;
  setUser: (user: User | null) => void;
  login: (user: User, accessToken: string, refreshToken?: string) => void;
  logout: () => Promise<void>;
  bootstrap: () => Promise<boolean>;
}

function clearClientSessionData() {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('voxera-tenant-storage');
      localStorage.removeItem('voxera-auth-storage');
      sessionStorage.clear();
    } catch {
      // Ignore storage clear failure if localStorage access is denied
    }

    if (document.cookie) {
      const cookies = document.cookie.split(';');
      for (const cookie of cookies) {
        const eqPos = cookie.indexOf('=');
        const name = eqPos > -1 ? cookie.substring(0, eqPos).trim() : cookie.trim();
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`;
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/;domain=${window.location.hostname}`;
      }
    }
  }
}

function isJwtExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const jsonStr =
      typeof window !== 'undefined' && window.atob
        ? window.atob(parts[1])
        : Buffer.from(parts[1], 'base64').toString('utf8');
    const payload = JSON.parse(jsonStr);
    if (!payload.exp) return false;
    // Buffer by 30 seconds
    return Date.now() >= payload.exp * 1000 - 30000;
  } catch {
    return true;
  }
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => {
      // Wire up apiClient with the in-memory access token getter and setter
      apiClient.configure({
        getAccessToken: () => get().accessToken,
        setAccessToken: (token) => set({ accessToken: token }),
        getRefreshToken: () => get().refreshToken,
        setTokens: (accessToken, refreshToken) =>
          set((state) => ({
            accessToken,
            refreshToken: refreshToken !== undefined ? refreshToken : state.refreshToken,
          })),
        onUnauthorized: () => {
          useTenantStore.getState().resetTenantState();
          queryClient.clear();
          clearClientSessionData();
          set({ user: null, accessToken: null, refreshToken: null, status: 'unauthenticated' });
        },
      });

      return {
        user: null,
        accessToken: null,
        refreshToken: null,
        status: 'idle',
        isInitialized: false,

        setAccessToken: (token) => {
          set({ accessToken: token });
        },

        setRefreshToken: (token) => {
          set({ refreshToken: token });
        },

        setTokens: (accessToken, refreshToken) => {
          set((state) => ({
            accessToken,
            refreshToken: refreshToken !== undefined ? refreshToken : state.refreshToken,
          }));
        },

        setUser: (user) => {
          set({ user, status: user ? 'authenticated' : 'unauthenticated' });
        },

        login: (user, accessToken, refreshToken) => {
          set({
            user,
            accessToken,
            refreshToken: refreshToken || null,
            status: 'authenticated',
            isInitialized: true,
          });
        },

        logout: async () => {
          const currentRefreshToken = get().refreshToken;
          try {
            await authApi.logout(currentRefreshToken ? { refreshToken: currentRefreshToken } : undefined);
          } catch {
            // Continue clearing local state even if backend logout throws
          }
          useTenantStore.getState().resetTenantState();
          queryClient.clear();
          clearClientSessionData();
          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            status: 'unauthenticated',
            isInitialized: true,
          });
        },

        bootstrap: async () => {
          const currentToken = get().accessToken;
          const currentRefreshToken = get().refreshToken;
          const currentUser = get().user;

          // If we already have an unexpired access token and user in storage, session is immediately ready
          if (currentToken && currentUser && !isJwtExpired(currentToken)) {
            set({ status: 'authenticated', isInitialized: true });
            return true;
          }

          // If token is expired or missing, attempt refresh if we have a refresh token or previous access token
          if (currentRefreshToken || currentToken) {
            set({ status: 'loading' });
            try {
              const res = await apiClient.post<{ accessToken: string; refreshToken?: string; user?: User }>(
                '/api/v1/auth/refresh',
                currentRefreshToken ? { refreshToken: currentRefreshToken } : {},
                { skipAuth: true }
              );

              const newAccessToken = res?.accessToken;
              const newRefreshToken = res?.refreshToken;

              if (newAccessToken) {
                let user: User | null = res?.user || null;
                if (!user && (currentUser || newAccessToken)) {
                  try {
                    const meRes = await apiClient.get<{ user: User }>('/api/v1/auth/me', {
                      headers: { Authorization: `Bearer ${newAccessToken}` },
                    });
                    user = meRes?.user || (meRes as any)?.data?.user || null;
                  } catch {
                    // Ignore if me endpoint fails
                  }
                }

                set({
                  accessToken: newAccessToken,
                  refreshToken: newRefreshToken || currentRefreshToken,
                  user: user || currentUser,
                  status: 'authenticated',
                  isInitialized: true,
                });
                return true;
              }
            } catch {
              // Refresh failed
            }
          }

          if (currentToken && currentUser) {
            set({ status: 'authenticated', isInitialized: true });
            return true;
          }

          set({
            user: null,
            accessToken: null,
            refreshToken: null,
            status: 'unauthenticated',
            isInitialized: true,
          });
          return false;
        },
      };
    },
    {
      name: 'voxera-auth-storage',
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        refreshToken: state.refreshToken,
      }),
    }
  )
);

