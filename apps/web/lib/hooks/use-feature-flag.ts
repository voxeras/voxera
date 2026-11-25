'use client';

import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../api/client';

export function useFeatureFlags() {
  const query = useQuery<Record<string, boolean>>({
    queryKey: ['feature-flags'],
    queryFn: async () => {
      try {
        return await apiClient.get<Record<string, boolean>>('/api/v1/feature-flags');
      } catch {
        return {};
      }
    },
    staleTime: 60000, // 1 minute cache
  });

  return {
    flags: query.data || {},
    isLoading: query.isLoading,
  };
}

export function useFeatureFlag(flagKey: string, defaultValue = false): boolean {
  const { flags, isLoading } = useFeatureFlags();
  if (isLoading) return defaultValue;
  return flags[flagKey] !== undefined ? flags[flagKey] : defaultValue;
}
