import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { contentApi, type CreateContentItemInput } from '../../api/content';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useContentList(filters?: {
  status?: string;
  label?: string;
  tag?: string;
  campaignId?: string;
  contentType?: string;
  limit?: number;
}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.content.list(orgId, wsId, filters),
    queryFn: () => contentApi.list(filters),
    enabled: Boolean(orgId && wsId),
  });
}

export function useContentItem(contentId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.content.detail(orgId, wsId, contentId),
    queryFn: () => contentApi.getById(contentId),
    enabled: Boolean(orgId && wsId && contentId),
  });
}

export function useContentVersions(contentId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.content.versions(orgId, wsId, contentId),
    queryFn: () => contentApi.getVersions(contentId),
    enabled: Boolean(orgId && wsId && contentId),
  });
}

export function useCreateContent() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (data: CreateContentItemInput) => contentApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'content'] });
    },
  });
}

export function useUpdateContent() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ contentId, data }: { contentId: string; data: Partial<CreateContentItemInput> }) =>
      contentApi.update(contentId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.content.detail(orgId, wsId, variables.contentId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'content'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.content.versions(orgId, wsId, variables.contentId) });
    },
  });
}

export function useDeleteContent() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (contentId: string) => contentApi.delete(contentId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'content'] });
    },
  });
}

export function useRestoreContentVersion() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ contentId, version, changeReason }: { contentId: string; version: number; changeReason?: string }) =>
      contentApi.restoreVersion(contentId, version, changeReason),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.content.detail(orgId, wsId, variables.contentId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'content'] });
      queryClient.invalidateQueries({ queryKey: queryKeys.content.versions(orgId, wsId, variables.contentId) });
    },
  });
}
