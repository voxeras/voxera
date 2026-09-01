import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { socialApi } from '../../api/social';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';
import type { SocialProviderAccount } from '@voxera/types';

export function useSocialProviders() {
  return useQuery({
    queryKey: queryKeys.social.providers,
    queryFn: () => socialApi.getProviders(),
  });
}

export function useSocialAccounts() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery({
    queryKey: queryKeys.social.accounts(orgId),
    queryFn: () => socialApi.listAccounts(),
    enabled: Boolean(orgId),
  });
}

export function useSocialAccount(accountId: string) {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery({
    queryKey: queryKeys.social.accountDetail(orgId, accountId),
    queryFn: () => socialApi.getAccount(accountId),
    enabled: Boolean(orgId && accountId),
  });
}

export function useWorkspaceSocialConnections() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.social.connections(orgId, wsId),
    queryFn: async () => {
      if (!orgId || !wsId) return [];
      const accounts = await socialApi.listAccounts();
      const connectionPromises = accounts.map(async (acc) => {
        const conns = await socialApi.getConnections(acc._id);
        const wsConn = conns.find((c) => c.workspaceId === wsId && c.status === 'active');
        return wsConn ? { account: acc, connection: wsConn } : null;
      });
      const results = await Promise.all(connectionPromises);
      return results.filter(Boolean) as Array<{ account: SocialProviderAccount; connection: any }>;
    },
    enabled: Boolean(orgId && wsId),
  });
}

export function useDisconnectSocialAccount() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: (accountId: string) => socialApi.disconnectAccount(accountId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.social.accounts(orgId) });
    },
  });
}

export function useAttachSocialAccountToWorkspace() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ accountId, workspaceId }: { accountId: string; workspaceId: string }) =>
      socialApi.attachToWorkspace(accountId, workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.social.connections(orgId, wsId) });
    },
  });
}

export function useDetachSocialAccountFromWorkspace() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ accountId, workspaceId }: { accountId: string; workspaceId: string }) =>
      socialApi.detachFromWorkspace(accountId, workspaceId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.social.connections(orgId, wsId) });
    },
  });
}
