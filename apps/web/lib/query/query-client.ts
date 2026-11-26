import { QueryCache, QueryClient } from '@tanstack/react-query';
import { create } from 'zustand';
import { ApiClientError } from '../api/errors';
import { isPlanFeatureError } from '../api/plan-errors';

/**
 * App-wide record of failed data loads. Screens that still default to `data = []`
 * would otherwise look empty when a request failed; the banner makes every failure visible.
 */
export const useLoadFailures = create<{ count: number; lastMessage: string | null; clear: () => void }>((set) => ({
  count: 0,
  lastMessage: null,
  clear: () => set({ count: 0, lastMessage: null }),
}));

function recordLoadFailure(error: unknown) {
  // Plan limits render an upgrade screen; expired sessions redirect to sign-in.
  if (isPlanFeatureError(error)) return;
  if (error instanceof ApiClientError && error.statusCode === 401) return;
  useLoadFailures.setState((state) => ({
    count: state.count + 1,
    lastMessage: error instanceof Error ? error.message : null,
  }));
}

export function createQueryClient(): QueryClient {
  return new QueryClient({
    queryCache: new QueryCache({ onError: recordLoadFailure }),
    defaultOptions: {
      queries: {
        staleTime: 1000 * 60 * 5, // 5 minutes
        gcTime: 1000 * 60 * 30, // 30 minutes
        refetchOnWindowFocus: false,
        retry: (failureCount, error) => {
          // Do NOT retry for auth or client validation errors
          if (error instanceof ApiClientError) {
            if (error.statusCode === 401 || error.statusCode === 403 || error.statusCode === 400 || error.statusCode === 404) {
              return false;
            }
          }
          return failureCount < 2;
        },
      },
      mutations: {
        retry: false,
      },
    },
  });
}

export const queryClient = createQueryClient();
