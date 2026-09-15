import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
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

function consumeOAuthReturnAccessToken(): string | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash?.startsWith('#')
    ? window.location.hash.slice(1)
    : window.location.hash;
  if (!hash) return null;
  const params = new URLSearchParams(hash);
  const token = params.get('access_token');
  if (!token) return null;
  params.delete('access_token');
  const remaining = params.toString();
  const nextUrl = `${window.location.pathname}${window.location.search}${remaining ? `#${remaining}` : ''}`;
  window.history.replaceState(null, '', nextUrl);
  return token;
}

const TOKEN_STORAGE_KEY = 'voxera-auth-tokens';

function decodeJwtPayload(token: string): { exp?: number } {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('Invalid JWT');
  const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
  const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
  const jsonStr =
    typeof window !== 'undefined' && window.atob
      ? window.atob(padded)
      : Buffer.from(padded, 'base64').toString('utf8');
  return JSON.parse(jsonStr);
}

function isJwtExpired(token: string | null): boolean {
  if (!token) return true;
  try {
    const payload = decodeJwtPayload(token);
    if (!payload.exp) return false;
    return Date.now() >= payload.exp * 1000 - 30000;
  } catch {
    return true;
  }
}

function readLegacySessionToken(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = sessionStorage.getItem(TOKEN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.accessToken || null;
  } catch {
    return null;
  }
}

let bootstrapInFlight: Promise<boolean> | null = null;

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

        login: (user, accessToken) => {
          set({
            user,
            accessToken,
            refreshToken: null,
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
            refreshToken: null,
            status: 'unauthenticated',
            isInitialized: true,
          });
        },

        bootstrap: async () => {
          if (bootstrapInFlight) {
            return bootstrapInFlight;
          }

          bootstrapInFlight = (async () => {
            if (typeof window !== 'undefined') {
              await useAuthStore.persist.rehydrate();
            }

            const hashToken = consumeOAuthReturnAccessToken();
            const legacyToken = readLegacySessionToken();
            if (hashToken || legacyToken) {
              set({ accessToken: hashToken || get().accessToken || legacyToken });
            }

            const currentToken = get().accessToken || hashToken || legacyToken;
            const currentUser = get().user;

            if (currentToken && currentUser && !isJwtExpired(currentToken)) {
              set({
                user: currentUser,
                accessToken: currentToken,
                status: 'authenticated',
                isInitialized: true,
              });
              return true;
            }

            if (currentToken && !isJwtExpired(currentToken)) {
              try {
                const meRes = await apiClient.get<{ user: User }>('/api/v1/auth/me', {
                  headers: { Authorization: `Bearer ${currentToken}` },
                });
                const user = meRes?.user || (meRes as any)?.data?.user || null;
                if (user) {
                  set({
                    user,
                    accessToken: currentToken,
                    status: 'authenticated',
                    isInitialized: true,
                  });
                  return true;
                }
              } catch {
                // Cookie refresh below
              }
            }

            set({ status: 'loading' });
            const newAccessToken = await apiClient.refreshAccessToken({ logoutOnFailure: false });
            if (newAccessToken) {
              let user: User | null = get().user || currentUser || null;
              if (!user) {
                try {
                  const meRes = await apiClient.get<{ user: User }>('/api/v1/auth/me', {
                    headers: { Authorization: `Bearer ${newAccessToken}` },
                  });
                  user = meRes?.user || (meRes as any)?.data?.user || null;
                } catch {
                  // Keep restored user if /me fails
                }
              }

              if (user) {
                set({
                  accessToken: newAccessToken,
                  refreshToken: null,
                  user,
                  status: 'authenticated',
                  isInitialized: true,
                });
                return true;
              }
            }

            if (currentToken && currentUser && !isJwtExpired(currentToken)) {
              set({
                accessToken: currentToken,
                user: currentUser,
                status: 'authenticated',
                isInitialized: true,
              });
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
          })().finally(() => {
            bootstrapInFlight = null;
          });

          return bootstrapInFlight;
        },
      };
    },
    {
      name: 'voxera-auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) =>
        ({
          user: state.user,
          accessToken: state.accessToken,
        }) as AuthState,
      skipHydration: true,
    }
  )
);

