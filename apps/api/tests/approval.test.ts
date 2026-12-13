import { ApprovalService } from '../src/modules/approvals/approval.service';
import { ApprovalWorkflowModel } from '@voxera/db/models/approval-workflow.model';
import { ApprovalRequestModel } from '@voxera/db/models/approval-request.model';
import { ApprovalStepModel } from '@voxera/db/models/approval-step.model';
import { ApprovalActionModel } from '@voxera/db/models/approval-action.model';
import { ContentItemModel } from '@voxera/db/models/content-item.model';
import { PublicationModel } from '@voxera/db/models/publication.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { ForbiddenError } from '../src/common/errors/forbidden-error';
import { ConflictError } from '../src/common/errors/conflict-error';
import type { TenantContext } from '@voxera/types';

// Submitting for approval notifies Slack/Teams in the background; keep it out of these tests
// so it can't run after the file finishes (an error when Jest runs in band, as in CI).
jest.mock('../src/modules/integrations/publish-notifier', () => ({
  ...jest.requireActual('../src/modules/integrations/publish-notifier'),
  notifyApprovalRequest: jest.fn().mockResolvedValue(undefined),
}));

describe('Approval Workflow Engine (Phase 5 Suite)', () => {
  let approvalService: ApprovalService;

  const mockTenantContext: TenantContext = {
    userId: 'user-manager-1',
    email: 'manager@voxera.io',
    organizationId: 'org-test-1',
    workspaceId: 'ws-test-1',
    orgRole: 'admin',
    workspaceRole: 'manager',
    permissions: ['approvals:*', 'approval_workflows:*'],
    requestId: 'req-approval-123',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    approvalService = new ApprovalService();

    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
  });

  describe('Sequential & Parallel Workflow Creation', () => {
    it('should create multi-step workflow with defined sequence and actors', async () => {
      const mockWorkflow = {
        _id: 'wf-multi-1',
        name: 'Two-stage marketing review',
        steps: [
          { sequence: 1, name: 'Content Lead', mode: 'sequential', requiredApprovals: 1 },
          { sequence: 2, name: 'Legal Counsel', mode: 'sequential', requiredApprovals: 1 },
        ],
      };

      jest.spyOn(ApprovalWorkflowModel, 'create').mockResolvedValue(mockWorkflow as any);

      const result = await approvalService.createWorkflow('user-1', mockTenantContext, {
        name: 'Two-stage marketing review',
        steps: [
          {
            sequence: 1,
            name: 'Content Lead',
            mode: 'sequential',
            assignedActors: [{ type: 'workspace_role', id: 'editor' }],
            requiredApprovals: 1,
          },
          {
            sequence: 2,
            name: 'Legal Counsel',
            mode: 'sequential',
            assignedActors: [{ type: 'org_role', id: 'admin' }],
            requiredApprovals: 1,
          },
        ],
      });

      expect(result._id).toBe('wf-multi-1');
      expect(ApprovalWorkflowModel.create).toHaveBeenCalled();
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'approval.workflow_created',
        })
      );
    });
  });

  describe('Approval Request Creation & Step Instantiation', () => {
    it('should create approval request tied to current content version and start step 1', async () => {
      const contentItem = {
        _id: 'content-1',
        organizationId: 'org-test-1',
        workspaceId: 'ws-test-1',
        currentVersion: 3,
        status: 'draft',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(ContentItemModel, 'findOne').mockResolvedValue(contentItem as any);
      jest.spyOn(ApprovalRequestModel, 'updateMany').mockResolvedValue({} as any);
      jest.spyOn(ApprovalWorkflowModel, 'findOne').mockReturnValue({
        sort: jest.fn().mockResolvedValue(null),
      } as any);

      const mockRequest = {
        _id: 'req-1',
        contentItemId: 'content-1',
        contentVersion: 3,
        status: 'pending',
        currentStepSequence: 1,
      };

      jest.spyOn(ApprovalRequestModel, 'create').mockResolvedValue(mockRequest as any);

      const mockStep = {
        _id: 'step-1',
        approvalRequestId: 'req-1',
        sequence: 1,
        name: 'Manager Review',
        status: 'in_progress',
      };
      jest.spyOn(ApprovalStepModel, 'create').mockResolvedValue(mockStep as any);

      const result = await approvalService.createApprovalRequest(
        'user-1',
        mockTenantContext,
        'content-1',
        {}
      );

      expect(result.request._id).toBe('req-1');
      expect(result.request.contentVersion).toBe(3);
      expect(contentItem.status).toBe('in_review');
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'approval.request_created',
        })
      );
    });
  });

  describe('Approval Action Execution & Actor Authorization', () => {
    it('should reject approval action if actor is not authorized for the step', async () => {
      const mockRequest = {
        _id: 'req-1',
        contentItemId: 'content-1',
        contentVersion: 1,
        status: 'pending',
        currentStepSequence: 1,
        save: jest.fn(),
      };

      const mockStep = {
        _id: 'step-1',
        sequence: 1,
        status: 'in_progress',
        assignedActors: [{ type: 'user', id: 'specific-authorized-user-999' }],
        requiredApprovals: 1,
      };

      jest.spyOn(ApprovalRequestModel, 'findOne').mockResolvedValue(mockRequest as any);
      jest.spyOn(ApprovalStepModel, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue([mockStep]),
      } as any);
      jest.spyOn(ApprovalActionModel, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      } as any);

      jest.spyOn(ContentItemModel, 'findById').mockResolvedValue({
        _id: 'content-1',
        currentVersion: 1,
      } as any);

      const unauthorizedContext: TenantContext = {
        ...mockTenantContext,
        userId: 'unauthorized-user',
        orgRole: 'member',
        workspaceRole: 'contributor',
      };

      await expect(
        approvalService.submitApprovalAction(
          'unauthorized-user',
          unauthorizedContext,
          'req-1',
          { action: 'approved' }
        )
      ).rejects.toThrow(ForbiddenError);
    });

    it('should supersede approval request if content version has drifted', async () => {
      const mockRequest = {
        _id: 'req-1',
        contentItemId: 'content-1',
        contentVersion: 1, // Request was for version 1
        status: 'pending',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(ApprovalRequestModel, 'findOne').mockResolvedValue(mockRequest as any);
      jest.spyOn(ApprovalStepModel, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      } as any);
      jest.spyOn(ApprovalActionModel, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      } as any);

      // Content item is now on version 2
      jest.spyOn(ContentItemModel, 'findById').mockResolvedValue({
        _id: 'content-1',
        currentVersion: 2,
      } as any);

      await expect(
        approvalService.submitApprovalAction(
          'user-manager-1',
          mockTenantContext,
          'req-1',
          { action: 'approved' }
        )
      ).rejects.toThrow(ConflictError);

      expect(mockRequest.status).toBe('superseded');
    });

    it('should approve step and transition content item to approved status on final step', async () => {
      const mockRequest = {
        _id: 'req-1',
        contentItemId: 'content-1',
        contentVersion: 1,
        status: 'pending',
        currentStepSequence: 1,
        save: jest.fn().mockResolvedValue(true),
      };

      const mockStep = {
        _id: 'step-1',
        sequence: 1,
        status: 'in_progress',
        assignedActors: [{ type: 'workspace_role', id: 'manager' }],
        requiredApprovals: 1,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(ApprovalRequestModel, 'findOne').mockResolvedValue(mockRequest as any);
      jest.spyOn(ApprovalStepModel, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue([mockStep]),
      } as any);
      jest.spyOn(ApprovalActionModel, 'find').mockReturnValue({
        sort: jest.fn().mockResolvedValue([]),
      } as any);

      const contentItem = {
        _id: 'content-1',
        currentVersion: 1,
        status: 'in_review',
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(ContentItemModel, 'findById').mockResolvedValue(contentItem as any);
      jest.spyOn(ApprovalActionModel, 'findOne').mockResolvedValue(null);
      jest.spyOn(ApprovalActionModel, 'create').mockResolvedValue({} as any);
      jest.spyOn(ApprovalActionModel, 'countDocuments').mockResolvedValue(1);
      jest.spyOn(PublicationModel, 'updateMany').mockResolvedValue({} as any);

      const result = await approvalService.submitApprovalAction(
        'user-manager-1',
        mockTenantContext,
        'req-1',
        { action: 'approved' }
      );

      expect(mockStep.status).toBe('approved');
      expect(mockRequest.status).toBe('approved');
      expect(contentItem.status).toBe('approved');
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'approval.request_approved',
        })
      );
    });
  });
});
