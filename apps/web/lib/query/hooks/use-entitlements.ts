import { useQuery } from '@tanstack/react-query';
import type { PlanFeature } from '@voxera/constants';
import { billingApi } from '../../api/billing';
import { useTenantStore } from '../../tenant/tenant-store';

export function useEntitlements() {
  const orgId = useTenantStore((state) => state.activeOrganization?._id || '');
  return useQuery({
    queryKey: ['billing', 'entitlements', orgId],
    queryFn: () => billingApi.getEntitlements(),
    enabled: Boolean(orgId),
    staleTime: 5 * 60 * 1000,
  });
}

/**
 * Whether the active organization's plan includes a feature.
 * `allowed` is undefined while loading so callers can avoid flashing a lock.
 */
export function useHasFeature(feature: PlanFeature): { allowed: boolean | undefined; isLoading: boolean; isError: boolean } {
  const { data, isLoading, isError } = useEntitlements();
  return { allowed: data ? data.features.includes(feature) : undefined, isLoading, isError };
}
