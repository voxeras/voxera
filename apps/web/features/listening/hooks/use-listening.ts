import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { listeningApi } from '../../../lib/api/listening';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { queryKeys } from '../../../lib/query/query-keys';
import type { ListeningStream, ListeningAlertRule } from '../types/listening.types';

export function useListeningStreams() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<ListeningStream[]>({
    queryKey: queryKeys.listening.streams(orgId, wsId),
    queryFn: () => listeningApi.listStreams(),
    enabled: Boolean(orgId),
  });
}

export function useListeningStream(streamId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<ListeningStream>({
    queryKey: queryKeys.listening.streamDetail(orgId, wsId, streamId),
    queryFn: () => listeningApi.getStream(streamId),
    enabled: Boolean(orgId && streamId),
  });
}

export function useListeningFeed(filters: { streamId?: string; sentiment?: string; provider?: string } = {}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.listening.feed(orgId, wsId, filters.streamId),
    queryFn: () => listeningApi.getFeed(filters),
    enabled: Boolean(orgId),
  });
}

export function useListeningAlerts() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<ListeningAlertRule[]>({
    queryKey: queryKeys.listening.alerts(orgId, wsId),
    queryFn: () => listeningApi.listAlerts(),
    enabled: Boolean(orgId),
  });
}

export function useCreateListeningStream() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (data: Partial<ListeningStream>) => listeningApi.createStream(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.listening.streams(orgId, wsId) });
    },
  });
}

export function useCreateListeningAlert() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (data: Partial<ListeningAlertRule>) => listeningApi.createAlert(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.listening.alerts(orgId, wsId) });
    },
  });
}
