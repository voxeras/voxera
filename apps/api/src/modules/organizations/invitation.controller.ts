import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { invitationService, InvitationService } from './invitation.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class InvitationController extends BaseController {
  constructor(private readonly invitations: InvitationService = invitationService) {
    super();
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { organizationId } = req.params;
      const result = await this.invitations.listInvitations(organizationId);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { organizationId } = req.params;
      const result = await this.invitations.createInvitation(
        organizationId,
        req.user.id,
        req.body
      );
      this.created(res, result);
    } catch (error) {
      next(error);
    }
  }

  async preview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { token } = req.params;
      const result = await this.invitations.getInvitationByToken(token);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async accept(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { token } = req.params;
      const result = await this.invitations.acceptInvitation(token, req.user);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async resend(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { organizationId, invitationId } = req.params;
      const result = await this.invitations.resendInvitation(
        organizationId,
        invitationId,
        req.user.id
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async revoke(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { organizationId, invitationId } = req.params;
      const result = await this.invitations.revokeInvitation(organizationId, invitationId);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }
}

export const invitationController = new InvitationController();
