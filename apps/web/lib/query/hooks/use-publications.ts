import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  publicationsApi,
  type CreatePublicationInput,
  type SchedulePublicationInput,
} from '../../api/publications';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function usePublications(filters?: { contentItemId?: string; status?: string }) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.publications.list(orgId, wsId, filters),
    queryFn: () => publicationsApi.list(filters),
    enabled: Boolean(orgId && wsId),
  });
}

export function usePublication(publicationId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.publications.detail(orgId, wsId, publicationId),
    queryFn: () => publicationsApi.getById(publicationId),
    enabled: Boolean(orgId && wsId && publicationId),
  });
}

export function usePublicationAttempts(publicationId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.publications.attempts(orgId, wsId, publicationId),
    queryFn: () => publicationsApi.getAttempts(publicationId),
    enabled: Boolean(orgId && wsId && publicationId),
  });
}

export function usePublicationInsights(publicationId: string, enabled = true) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: [...queryKeys.publications.detail(orgId, wsId, publicationId), 'insights'],
    queryFn: () => publicationsApi.getInsights(publicationId),
    enabled: Boolean(orgId && wsId && publicationId && enabled),
  });
}

export function useCreatePublication() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ contentItemId, data }: { contentItemId: string; data: CreatePublicationInput }) =>
      publicationsApi.create(contentItemId, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'publications'] });
    },
  });
}

export function usePublishImmediately() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (publicationId: string) => publicationsApi.publishImmediately(publicationId),
    onSuccess: (_, publicationId) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.publications.detail(orgId, wsId, publicationId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'publications'] });
    },
  });
}

export function useSchedulePublication() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ publicationId, data }: { publicationId: string; data: SchedulePublicationInput }) =>
      publicationsApi.schedule(publicationId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.publications.detail(orgId, wsId, variables.publicationId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'publications'] });
    },
  });
}

export function useReschedulePublication() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ publicationId, data }: { publicationId: string; data: SchedulePublicationInput }) =>
      publicationsApi.reschedule(publicationId, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.publications.detail(orgId, wsId, variables.publicationId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'publications'] });
    },
  });
}

export function useCancelPublication() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ publicationId, reason }: { publicationId: string; reason?: string }) =>
      publicationsApi.cancel(publicationId, reason),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.publications.detail(orgId, wsId, variables.publicationId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'publications'] });
    },
  });
}

export function useRetryPublication() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ publicationId, reason }: { publicationId: string; reason?: string }) =>
      publicationsApi.retry(publicationId, reason),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.publications.detail(orgId, wsId, variables.publicationId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'publications'] });
    },
  });
}
