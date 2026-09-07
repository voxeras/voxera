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
  status: AuthStatus;
  isInitialized: boolean;

  setAccessToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  login: (user: User, accessToken: string) => void;
  logout: () => Promise<void>;
  bootstrap: () => Promise<boolean>;
}

function clearClientSessionData() {
  if (typeof window !== 'undefined') {
    try {
      localStorage.removeItem('voxera-tenant-storage');
      localStorage.removeItem('voxera-auth-storage');
      sessionStorage.clear();
    } catch {}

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

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => {
      // Wire up apiClient with the in-memory access token getter and setter
      apiClient.configure({
        getAccessToken: () => get().accessToken,
        setAccessToken: (token) => set({ accessToken: token }),
        onUnauthorized: () => {
          useTenantStore.getState().resetTenantState();
          queryClient.clear();
          clearClientSessionData();
          set({ user: null, accessToken: null, status: 'unauthenticated' });
        },
      });

      return {
        user: null,
        accessToken: null,
        status: 'idle',
        isInitialized: false,

        setAccessToken: (token) => {
          set({ accessToken: token });
        },

        setUser: (user) => {
          set({ user, status: user ? 'authenticated' : 'unauthenticated' });
        },

        login: (user, accessToken) => {
          set({
            user,
            accessToken,
            status: 'authenticated',
            isInitialized: true,
          });
        },

        logout: async () => {
          try {
            await authApi.logout();
          } catch {
            // Continue clearing local state even if backend logout throws
          }
          useTenantStore.getState().resetTenantState();
          queryClient.clear();
          clearClientSessionData();
          set({
            user: null,
            accessToken: null,
            status: 'unauthenticated',
            isInitialized: true,
          });
        },

        bootstrap: async () => {
          const currentToken = get().accessToken;
          const currentUser = get().user;

          if (currentToken && currentUser) {
            set({ status: 'authenticated', isInitialized: true });
          } else {
            set({ status: 'loading' });
          }

          try {
            // Attempt silent refresh using HTTP-only cookie
            const res = await apiClient.post<{ accessToken: string; user?: User }>(
              '/api/v1/auth/refresh',
              {},
              { skipAuth: true }
            );

            const token = res?.accessToken;
            if (token) {
              let user: User | null = res?.user || null;
              if (!user) {
                try {
                  const meRes = await apiClient.get<{ user: User }>('/api/v1/auth/me', {
                    headers: { Authorization: `Bearer ${token}` },
                  });
                  user = meRes?.user || (meRes as any)?.data?.user || null;
                } catch {
                  // Ignore if me endpoint fails
                }
              }

              set({
                accessToken: token,
                user: user || currentUser,
                status: 'authenticated',
                isInitialized: true,
              });
              return true;
            }
          } catch {
            // If refresh fails, check if we had a valid local session
            if (!currentToken) {
              set({
                user: null,
                accessToken: null,
                status: 'unauthenticated',
                isInitialized: true,
              });
              return false;
            }
          }

          if (currentToken && currentUser) {
            set({ status: 'authenticated', isInitialized: true });
            return true;
          }

          set({
            user: null,
            accessToken: null,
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
      }),
    }
  )
);

