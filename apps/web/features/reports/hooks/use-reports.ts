import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { reportsApi } from '../../../lib/api/reports';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { queryKeys } from '../../../lib/query/query-keys';
import type { ReportDocument, ReportSchedule } from '../types/report.types';

export function useReports() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<ReportDocument[]>({
    queryKey: queryKeys.reports.list(orgId, wsId),
    queryFn: () => reportsApi.list(),
    enabled: Boolean(orgId),
  });
}

export function useReport(reportId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery<ReportDocument>({
    queryKey: queryKeys.reports.detail(orgId, wsId, reportId),
    queryFn: () => reportsApi.getById(reportId),
    enabled: Boolean(orgId && reportId),
  });
}

export function useCreateReport() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (data: Partial<ReportDocument>) => reportsApi.create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.list(orgId, wsId) });
    },
  });
}

export function useUpdateReport() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ reportId, data }: { reportId: string; data: Partial<ReportDocument> }) =>
      reportsApi.update(reportId, data),
    onSuccess: (_, { reportId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.list(orgId, wsId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.detail(orgId, wsId, reportId) });
    },
  });
}

export function useDeleteReport() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (reportId: string) => reportsApi.delete(reportId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.list(orgId, wsId) });
    },
  });
}

export function useUpdateReportSchedule() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({ reportId, schedule }: { reportId: string; schedule: ReportSchedule }) =>
      reportsApi.updateSchedule(reportId, schedule),
    onSuccess: (_, { reportId }) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.reports.detail(orgId, wsId, reportId) });
    },
  });
}
