import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { organizationsApi, type CreateOrganizationInput, type InviteMemberInput } from '../../api/organizations';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';
import type { OrgRole, Organization } from '@voxera/types';

export function useOrganizations() {
  return useQuery({
    queryKey: queryKeys.organizations.all,
    queryFn: () => organizationsApi.list(),
  });
}

export function useOrganization(orgId: string) {
  return useQuery({
    queryKey: queryKeys.organizations.detail(orgId),
    queryFn: () => organizationsApi.getById(orgId),
    enabled: Boolean(orgId),
  });
}

export function useOrganizationMembers(orgId: string) {
  return useQuery({
    queryKey: queryKeys.organizations.members(orgId),
    queryFn: () => organizationsApi.getMembers(orgId),
    enabled: Boolean(orgId),
  });
}

export function useOrganizationInvitations(orgId: string) {
  return useQuery({
    queryKey: queryKeys.organizations.invitations(orgId),
    queryFn: () => organizationsApi.getInvitations(orgId),
    enabled: Boolean(orgId),
  });
}

export function useCreateOrganization() {
  const queryClient = useQueryClient();
  const { setActiveOrganization, setAvailableOrganizations, availableOrganizations } = useTenantStore();

  return useMutation({
    mutationFn: (data: CreateOrganizationInput) => organizationsApi.create(data),
    onSuccess: (newOrg) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all });
      setAvailableOrganizations([...availableOrganizations, newOrg]);
      setActiveOrganization(newOrg);
    },
  });
}

export function useUpdateOrganization() {
  const queryClient = useQueryClient();
  const { activeOrganization, setActiveOrganization, setAvailableOrganizations, availableOrganizations } = useTenantStore();

  return useMutation({
    mutationFn: ({ orgId, data }: { orgId: string; data: Partial<CreateOrganizationInput> }) =>
      organizationsApi.update(orgId, data),
    onSuccess: (updatedOrg, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.detail(orgId) });
      if (activeOrganization?._id === orgId) {
        setActiveOrganization(updatedOrg);
      }
      setAvailableOrganizations(
        availableOrganizations.map((o: Organization) => (o._id === orgId ? updatedOrg : o))
      );
    },
  });
}

export function useDeleteOrganization() {
  const queryClient = useQueryClient();
  const { activeOrganization, setActiveOrganization, setActiveWorkspace, setAvailableOrganizations, availableOrganizations } = useTenantStore();

  return useMutation({
    mutationFn: (orgId: string) => organizationsApi.delete(orgId),
    onSuccess: (_, orgId) => {
      // Cleanly clear cached data for this organization
      queryClient.removeQueries({ queryKey: ['organizations', orgId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all });

      const remaining = availableOrganizations.filter((o: Organization) => o._id !== orgId);
      setAvailableOrganizations(remaining);

      if (activeOrganization?._id === orgId) {
        if (remaining.length > 0) {
          setActiveOrganization(remaining[0]);
        } else {
          setActiveOrganization(null);
          setActiveWorkspace(null);
        }
      }
    },
  });
}

export function useTransferOwnership() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, newOwnerId }: { orgId: string; newOwnerId: string }) =>
      organizationsApi.transferOwnership(orgId, newOwnerId),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all });
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.detail(orgId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.members(orgId) });
    },
  });
}

export function useLeaveOrganization() {
  const queryClient = useQueryClient();
  const { activeOrganization, setActiveOrganization, setActiveWorkspace, setAvailableOrganizations, availableOrganizations } = useTenantStore();

  return useMutation({
    mutationFn: (orgId: string) => organizationsApi.leave(orgId),
    onSuccess: (_, orgId) => {
      queryClient.removeQueries({ queryKey: ['organizations', orgId] });
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.all });

      const remaining = availableOrganizations.filter((o: Organization) => o._id !== orgId);
      setAvailableOrganizations(remaining);

      if (activeOrganization?._id === orgId) {
        if (remaining.length > 0) {
          setActiveOrganization(remaining[0]);
        } else {
          setActiveOrganization(null);
          setActiveWorkspace(null);
        }
      }
    },
  });
}

export function useUpdateOrganizationMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      orgId,
      memberId,
      orgRole,
    }: {
      orgId: string;
      memberId: string;
      orgRole: OrgRole;
    }) => organizationsApi.updateMemberRole(orgId, memberId, orgRole),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.members(orgId) });
    },
  });
}

export function useRemoveOrganizationMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, memberId }: { orgId: string; memberId: string }) =>
      organizationsApi.removeMember(orgId, memberId),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.members(orgId) });
    },
  });
}

export function useInviteMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, data }: { orgId: string; data: InviteMemberInput }) =>
      organizationsApi.inviteMember(orgId, data),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.invitations(orgId) });
    },
  });
}

export function useResendInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, invitationId }: { orgId: string; invitationId: string }) =>
      organizationsApi.resendInvitation(orgId, invitationId),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.invitations(orgId) });
    },
  });
}

export function useRevokeInvitation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ orgId, invitationId }: { orgId: string; invitationId: string }) =>
      organizationsApi.revokeInvitation(orgId, invitationId),
    onSuccess: (_, { orgId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.organizations.invitations(orgId) });
    },
  });
}

/**
 * The active organization's brand kit (logo, colors, fonts) for the image editor.
 * The organization list only carries summaries, so this reads the full record.
 */
export function useBrandKit() {
  const orgId = useTenantStore((s) => s.activeOrganization?._id || '');
  const query = useQuery({
    queryKey: ['organizations', orgId, 'brand-kit'],
    queryFn: async () => (await organizationsApi.getById(orgId)).brandKit || null,
    enabled: !!orgId,
    staleTime: 5 * 60_000,
  });
  return query.data ?? null;
}
