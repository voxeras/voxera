import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { integrationsApi, type ThirdPartyIntegration } from '../../api/integrations';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useIntegrations() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<ThirdPartyIntegration[]>({
    queryKey: queryKeys.integrations.list(orgId, wsId),
    queryFn: () => integrationsApi.list(),
    enabled: Boolean(orgId),
  });
}

export function useSaveIntegration() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ id, destination, signingSecret, fields }: { id: string; destination: string; signingSecret?: string; fields?: Record<string, string> }) =>
      integrationsApi.save(id, destination, signingSecret, fields),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.integrations.list(orgId, wsId) });
    },
  });
}

export function useToggleIntegration() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      integrationsApi.toggle(id, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.integrations.list(orgId, wsId) });
    },
  });
}
