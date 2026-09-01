import { useQuery } from '@tanstack/react-query';
import { auditApi, type AuditLogEntry } from '../../api/audit';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useAuditLogs(filters?: { action?: string; resourceType?: string }) {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery<AuditLogEntry[]>({
    queryKey: queryKeys.audit.list(orgId, filters),
    queryFn: () => auditApi.list(filters),
    enabled: Boolean(orgId),
  });
}
