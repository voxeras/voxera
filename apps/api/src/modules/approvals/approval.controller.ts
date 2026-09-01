import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { approvalService } from './approval.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class ApprovalController extends BaseController {
  async createWorkflow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const workflow = await approvalService.createWorkflow(
        req.user.id,
        req.tenantContext,
        req.body
      );
      this.created(res, workflow);
    } catch (error) {
      next(error);
    }
  }

  async listWorkflows(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const workflows = await approvalService.listWorkflows(req.tenantContext);
      this.ok(res, workflows);
    } catch (error) {
      next(error);
    }
  }

  async getWorkflow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { workflowId } = req.params;
      const workflow = await approvalService.getWorkflowById(req.tenantContext, workflowId);
      this.ok(res, workflow);
    } catch (error) {
      next(error);
    }
  }

  async updateWorkflow(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { workflowId } = req.params;
      const workflow = await approvalService.updateWorkflow(
        req.user.id,
        req.tenantContext,
        workflowId,
        req.body
      );
      this.ok(res, workflow);
    } catch (error) {
      next(error);
    }
  }

  async createApprovalRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId } = req.params;
      const result = await approvalService.createApprovalRequest(
        req.user.id,
        req.tenantContext,
        contentId,
        req.body
      );
      this.created(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getApprovalRequest(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { requestId } = req.params;
      const result = await approvalService.getApprovalRequestById(
        req.tenantContext,
        requestId
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async submitAction(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { requestId } = req.params;
      const result = await approvalService.submitApprovalAction(
        req.user.id,
        req.tenantContext,
        requestId,
        req.body
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getPendingApprovals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const pending = await approvalService.listPendingApprovalsForUser(
        req.user.id,
        req.tenantContext
      );
      this.ok(res, pending);
    } catch (error) {
      next(error);
    }
  }

  async listContentRequests(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId } = req.params;
      const requests = await approvalService.listApprovalRequests(
        req.tenantContext,
        contentId
      );
      this.ok(res, requests);
    } catch (error) {
      next(error);
    }
  }
}

export const approvalController = new ApprovalController();
