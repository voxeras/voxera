import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { workspacesApi, type CreateWorkspaceInput } from '../../api/workspaces';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';
import type { WorkspaceRole, Workspace } from '@voxera/types';

export function useWorkspaces(orgId?: string) {
  const { activeOrganization } = useTenantStore();
  const targetOrgId = orgId || activeOrganization?._id || '';

  return useQuery({
    queryKey: queryKeys.workspaces.all(targetOrgId),
    queryFn: () => workspacesApi.list(),
    enabled: Boolean(targetOrgId),
  });
}

export function useWorkspace(workspaceId: string, orgId?: string) {
  const { activeOrganization } = useTenantStore();
  const targetOrgId = orgId || activeOrganization?._id || '';

  return useQuery({
    queryKey: queryKeys.workspaces.detail(targetOrgId, workspaceId),
    queryFn: () => workspacesApi.getById(workspaceId),
    enabled: Boolean(targetOrgId && workspaceId),
  });
}

export function useWorkspaceMembers(workspaceId: string, orgId?: string) {
  const { activeOrganization } = useTenantStore();
  const targetOrgId = orgId || activeOrganization?._id || '';

  return useQuery({
    queryKey: queryKeys.workspaces.members(targetOrgId, workspaceId),
    queryFn: () => workspacesApi.getMembers(workspaceId),
    enabled: Boolean(targetOrgId && workspaceId),
  });
}

export function useCreateWorkspace() {
  const queryClient = useQueryClient();
  const { activeOrganization, setActiveWorkspace, setAvailableWorkspaces, availableWorkspaces } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: (data: CreateWorkspaceInput) => workspacesApi.create(data),
    onSuccess: (newWs) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all(orgId) });
      setAvailableWorkspaces([...availableWorkspaces, newWs]);
      setActiveWorkspace(newWs);
    },
  });
}

export function useUpdateWorkspace() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace, setActiveWorkspace, setAvailableWorkspaces, availableWorkspaces } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: ({
      workspaceId,
      data,
    }: {
      workspaceId: string;
      data: Partial<CreateWorkspaceInput>;
    }) => workspacesApi.update(workspaceId, data),
    onSuccess: (updatedWs, { workspaceId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all(orgId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.detail(orgId, workspaceId) });
      if (activeWorkspace?._id === workspaceId) {
        setActiveWorkspace(updatedWs);
      }
      setAvailableWorkspaces(
        availableWorkspaces.map((w: Workspace) => (w._id === workspaceId ? updatedWs : w))
      );
    },
  });
}

export function useDeleteWorkspace() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace, setActiveWorkspace, setAvailableWorkspaces, availableWorkspaces } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: (workspaceId: string) => workspacesApi.delete(workspaceId),
    onSuccess: (_, workspaceId) => {
      // Clear workspace-scoped cache
      queryClient.removeQueries({
        queryKey: ['organizations', orgId, 'workspaces', workspaceId],
      });
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.all(orgId) });

      const remaining = availableWorkspaces.filter((w: Workspace) => w._id !== workspaceId);
      setAvailableWorkspaces(remaining);

      if (activeWorkspace?._id === workspaceId) {
        if (remaining.length > 0) {
          setActiveWorkspace(remaining[0]);
        } else {
          setActiveWorkspace(null);
        }
      }
    },
  });
}

export function useAddWorkspaceMember() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: ({
      workspaceId,
      userId,
      workspaceRole,
    }: {
      workspaceId: string;
      userId: string;
      workspaceRole: WorkspaceRole;
    }) => workspacesApi.addMember(workspaceId, { userId, workspaceRole }),
    onSuccess: (_, { workspaceId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.members(orgId, workspaceId) });
    },
  });
}

export function useUpdateWorkspaceMember() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: ({
      workspaceId,
      memberId,
      workspaceRole,
    }: {
      workspaceId: string;
      memberId: string;
      workspaceRole: WorkspaceRole;
    }) => workspacesApi.updateMemberRole(workspaceId, memberId, workspaceRole),
    onSuccess: (_, { workspaceId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.members(orgId, workspaceId) });
    },
  });
}

export function useRemoveWorkspaceMember() {
  const queryClient = useQueryClient();
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useMutation({
    mutationFn: ({
      workspaceId,
      memberId,
    }: {
      workspaceId: string;
      memberId: string;
    }) => workspacesApi.removeMember(workspaceId, memberId),
    onSuccess: (_, { workspaceId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.workspaces.members(orgId, workspaceId) });
    },
  });
}
