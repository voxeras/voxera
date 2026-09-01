import { useQuery } from '@tanstack/react-query';
import { billingApi, type SubscriptionInfo, type UsageMetrics, type BillingInvoice } from '../../api/billing';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useSubscription() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery<SubscriptionInfo>({
    queryKey: queryKeys.billing.subscription(orgId),
    queryFn: () => billingApi.getSubscription(),
    enabled: Boolean(orgId),
  });
}

export function useUsageMetrics() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery<UsageMetrics>({
    queryKey: queryKeys.billing.usage(orgId),
    queryFn: () => billingApi.getUsage(),
    enabled: Boolean(orgId),
  });
}

export function useInvoices() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery<BillingInvoice[]>({
    queryKey: queryKeys.billing.invoices(orgId),
    queryFn: () => billingApi.getInvoices(),
    enabled: Boolean(orgId),
  });
}
