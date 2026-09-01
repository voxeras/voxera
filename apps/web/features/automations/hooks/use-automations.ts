import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { automationsApi } from '../../../lib/api/automations';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { queryKeys } from '../../../lib/query/query-keys';
import type { AutomationRule } from '../types/automation.types';

export function useAutomations() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<AutomationRule[]>({
    queryKey: queryKeys.automations.list(orgId, wsId),
    queryFn: () => automationsApi.list(),
    enabled: Boolean(orgId),
  });
}

export function useAutomation(automationId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<AutomationRule>({
    queryKey: queryKeys.automations.detail(orgId, wsId, automationId),
    queryFn: () => automationsApi.getById(automationId),
    enabled: Boolean(orgId && automationId),
  });
}

export function useAutomationRuns(automationId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.automations.runs(orgId, wsId, automationId),
    queryFn: () => automationsApi.getRuns(automationId),
    enabled: Boolean(orgId && automationId),
  });
}

export function useCreateAutomation() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (data: Partial<AutomationRule>) => automationsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.automations.list(orgId, wsId) });
    },
  });
}

export function useUpdateAutomation() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({
      automationId,
      data,
    }: {
      automationId: string;
      data: Partial<AutomationRule>;
    }) => automationsApi.update(automationId, data),
    onSuccess: (_, { automationId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.automations.list(orgId, wsId) });
      queryClient.invalidateQueries({
        queryKey: queryKeys.automations.detail(orgId, wsId, automationId),
      });
    },
  });
}

export function useDeleteAutomation() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (automationId: string) => automationsApi.delete(automationId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.automations.list(orgId, wsId) });
    },
  });
}
