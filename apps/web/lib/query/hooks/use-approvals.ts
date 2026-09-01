import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { approvalsApi } from '../../api/approvals';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useApprovalWorkflows() {
  const { activeOrganization } = useTenantStore();
  const orgId = activeOrganization?._id || '';

  return useQuery({
    queryKey: queryKeys.approvals.workflows(orgId),
    queryFn: () => approvalsApi.listWorkflows(),
    enabled: Boolean(orgId),
  });
}

export function useApprovalRequests(filters?: { status?: string }) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.approvals.requests(orgId, wsId, filters),
    queryFn: () => approvalsApi.listRequests(filters),
    enabled: Boolean(orgId && wsId),
  });
}

export function useApprovalRequest(requestId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.approvals.requestDetail(orgId, wsId, requestId),
    queryFn: () => approvalsApi.getRequest(requestId),
    enabled: Boolean(orgId && wsId && requestId),
  });
}

export function useSubmitApprovalAction() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: ({
      requestId,
      action,
      comment,
    }: {
      requestId: string;
      action: 'approve' | 'reject' | 'changes_requested';
      comment?: string;
    }) => approvalsApi.submitAction(requestId, { action, comment }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.approvals.requestDetail(orgId, wsId, variables.requestId) });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'approval-requests'] });
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'content'] });
    },
  });
}
