import { useQuery } from '@tanstack/react-query';
import { analyticsApi } from '../../api/analytics';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useAnalyticsOverview(params: { dateRange?: string; comparison?: string; provider?: string } = {}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.analytics.overview(orgId, wsId, params),
    queryFn: () => analyticsApi.getOverview(params),
    enabled: Boolean(orgId),
  });
}

export function useSocialAnalytics(params: { dateRange?: string; provider?: string } = {}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.analytics.social(orgId, wsId, params),
    queryFn: () => analyticsApi.getSocial(params),
    enabled: Boolean(orgId),
  });
}

export function useContentAnalytics(params: { dateRange?: string; provider?: string } = {}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.analytics.content(orgId, wsId, params),
    queryFn: () => analyticsApi.getContent(params),
    enabled: Boolean(orgId),
  });
}

export function useLatestPostInsights(params: { provider?: string } = {}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: [...queryKeys.analytics.content(orgId, wsId, params), 'latest-posts'],
    queryFn: () => analyticsApi.getLatestPosts(params),
    enabled: Boolean(orgId),
  });
}

export function useAudienceAnalytics(params: { dateRange?: string; provider?: string } = {}) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.analytics.audience(orgId, wsId, params),
    queryFn: () => analyticsApi.getAudience(params),
    enabled: Boolean(orgId),
  });
}
