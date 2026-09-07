import { Router, Request, Response, NextFunction } from 'express';
import { approvalController } from './approval.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  workflowIdParamSchema,
  approvalRequestIdParamSchema,
  createApprovalWorkflowSchema,
  updateApprovalWorkflowSchema,
  createApprovalRequestSchema,
  submitApprovalActionSchema,
  contentIdParamSchema,
} from '@voxera/validation';

const workflowRouter: Router = Router();
const contentApprovalRouter: Router = Router({ mergeParams: true });
const approvalRouter: Router = Router();

// Workflows
workflowRouter.post(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('approval_workflows:create'),
  validate(createApprovalWorkflowSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => approvalController.createWorkflow(req, res, next)
);

workflowRouter.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('approval_workflows:read'),
  (req: Request, res: Response, next: NextFunction) => approvalController.listWorkflows(req, res, next)
);

workflowRouter.get(
  '/:workflowId',
  authenticate,
  resolveTenantContext,
  requirePermission('approval_workflows:read'),
  validate(workflowIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => approvalController.getWorkflow(req, res, next)
);

workflowRouter.patch(
  '/:workflowId',
  authenticate,
  resolveTenantContext,
  requirePermission('approval_workflows:update'),
  validate(workflowIdParamSchema, 'params'),
  validate(updateApprovalWorkflowSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => approvalController.updateWorkflow(req, res, next)
);

// Content-scoped Approval Requests
contentApprovalRouter.post(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:request'),
  validate(contentIdParamSchema, 'params'),
  validate(createApprovalRequestSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.createApprovalRequest(req, res, next)
);

contentApprovalRouter.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  validate(contentIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.listContentRequests(req, res, next)
);

// Standalone Approval Requests and Actions
approvalRouter.use('/workflows', workflowRouter);

approvalRouter.get(
  '/pending',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.getPendingApprovals(req, res, next)
);

approvalRouter.get(
  '/requests',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.listRequests(req, res, next)
);

approvalRouter.get(
  '/',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.listRequests(req, res, next)
);

approvalRouter.get(
  '/requests/:requestId',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  validate(approvalRequestIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.getApprovalRequest(req, res, next)
);

approvalRouter.get(
  '/:requestId',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:read'),
  validate(approvalRequestIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.getApprovalRequest(req, res, next)
);

approvalRouter.post(
  '/requests/:requestId/action',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:approve'),
  validate(approvalRequestIdParamSchema, 'params'),
  validate(submitApprovalActionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.submitAction(req, res, next)
);

approvalRouter.post(
  '/requests/:requestId/actions',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:approve'),
  validate(approvalRequestIdParamSchema, 'params'),
  validate(submitApprovalActionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.submitAction(req, res, next)
);

approvalRouter.post(
  '/:requestId/actions',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:approve'),
  validate(approvalRequestIdParamSchema, 'params'),
  validate(submitApprovalActionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.submitAction(req, res, next)
);

approvalRouter.post(
  '/:requestId/action',
  authenticate,
  resolveTenantContext,
  requirePermission('approvals:approve'),
  validate(approvalRequestIdParamSchema, 'params'),
  validate(submitApprovalActionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) =>
    approvalController.submitAction(req, res, next)
);

export const approvalWorkflowRoutes: Router = workflowRouter;
export const contentApprovalRoutes: Router = contentApprovalRouter;
export const approvalRoutes: Router = approvalRouter;
