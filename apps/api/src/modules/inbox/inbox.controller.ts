import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { InboxService } from './inbox.service';

export class InboxController extends BaseController {
  constructor(private readonly inboxService: InboxService = new InboxService()) {
    super();
  }

  public listConversations = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.inboxService.listConversations(organizationId, workspaceId || '', req.query as any);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getMessages = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { conversationId } = req.params;
      const data = await this.inboxService.getMessages(organizationId, conversationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public sendMessage = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const { conversationId } = req.params;
      const data = await this.inboxService.sendMessage(
        organizationId,
        workspaceId || '',
        conversationId,
        { id: req.user.id, name: req.user.firstName || req.user.email.split('@')[0] },
        req.body
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public updateConversation = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { conversationId } = req.params;
      const data = await this.inboxService.updateConversation(organizationId, conversationId, req.body);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public listCannedReplies = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.inboxService.listCannedReplies(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createCannedReply = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.inboxService.createCannedReply(
        organizationId,
        workspaceId || '',
        req.user.id,
        req.body
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };
}
