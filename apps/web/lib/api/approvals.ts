import { apiClient } from './client';

export interface ApprovalWorkflowRecord {
  _id: string;
  name: string;
  description?: string;
  stages: Array<{
    name: string;
    stepOrder: number;
    requiredApprovals: number;
    approverRoles?: string[];
    approverUserIds?: string[];
  }>;
  isDefault: boolean;
  isActive: boolean;
}

export interface ApprovalRequestRecord {
  _id: string;
  contentItemId: string;
  contentVersion: number;
  workflowId: string;
  currentStageIndex: number;
  status: 'pending' | 'approved' | 'rejected' | 'changes_requested' | 'superseded' | 'cancelled';
  history: Array<{
    stageIndex: number;
    action: string;
    userId: string;
    comment?: string;
    createdAt: string;
  }>;
  createdAt: string;
}

export const approvalsApi = {
  async listWorkflows(): Promise<ApprovalWorkflowRecord[]> {
    return apiClient.get<ApprovalWorkflowRecord[]>('/api/v1/approvals/workflows');
  },

  async createWorkflow(data: {
    name: string;
    description?: string;
    steps: Array<{
      sequence: number;
      name: string;
      mode?: 'sequential' | 'parallel';
      assignedActors: Array<{ type: 'user' | 'org_role' | 'workspace_role'; id: string }>;
      requiredApprovals?: number;
    }>;
  }): Promise<ApprovalWorkflowRecord> {
    return apiClient.post<ApprovalWorkflowRecord>('/api/v1/approvals/workflows', data);
  },

  async requestReview(contentId: string, workflowId?: string): Promise<{ request: { _id: string } }> {
    return apiClient.post<{ request: { _id: string } }>(`/api/v1/content/${contentId}/approval-requests`, {
      ...(workflowId ? { workflowId } : {}),
    });
  },

  async listRequests(params?: { status?: string }): Promise<ApprovalRequestRecord[]> {
    return apiClient.get<ApprovalRequestRecord[]>('/api/v1/approvals/requests', { params });
  },

  async getRequest(requestId: string): Promise<ApprovalRequestRecord> {
    return apiClient.get<ApprovalRequestRecord>(`/api/v1/approvals/requests/${requestId}`);
  },

  async submitAction(
    requestId: string,
    data: {
      action: 'approve' | 'reject' | 'changes_requested';
      comment?: string;
    }
  ): Promise<ApprovalRequestRecord> {
    return apiClient.post<ApprovalRequestRecord>(
      `/api/v1/approvals/requests/${requestId}/action`,
      data
    );
  },
};
