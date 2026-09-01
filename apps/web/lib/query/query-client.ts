import { QueryClient } from '@tanstack/react-query';
import { ApiClientError } from '../api/errors';

export function createQueryClient(): QueryClient {
  return new QueryClient({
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
