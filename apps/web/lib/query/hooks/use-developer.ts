import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { developerApi, type ApiKeyItem, type WebhookEndpoint } from '../../api/developer';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useApiKeys() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery<ApiKeyItem[]>({
    queryKey: queryKeys.developer.apiKeys(orgId),
    queryFn: () => developerApi.listApiKeys(),
    enabled: Boolean(orgId),
  });
}

export function useCreateApiKey() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: (data: { name: string; scopes: string[] }) => developerApi.createApiKey(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.developer.apiKeys(orgId) });
    },
  });
}

export function useDeleteApiKey() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: (keyId: string) => developerApi.deleteApiKey(keyId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.developer.apiKeys(orgId) });
    },
  });
}

export function useWebhooks() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery<WebhookEndpoint[]>({
    queryKey: queryKeys.developer.webhooks(orgId),
    queryFn: () => developerApi.listWebhooks(),
    enabled: Boolean(orgId),
  });
}

export function useCreateWebhook() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: (data: { url: string; events: string[]; description?: string }) =>
      developerApi.createWebhook(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.developer.webhooks(orgId) });
    },
  });
}

export function useDeleteWebhook() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: (webhookId: string) => developerApi.deleteWebhook(webhookId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.developer.webhooks(orgId) });
    },
  });
}
