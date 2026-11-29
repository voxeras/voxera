import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { ListeningService } from './listening.service';

export class ListeningController extends BaseController {
  constructor(private readonly listeningService: ListeningService = new ListeningService()) {
    super();
  }

  public listStreams = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.listStreams(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getStream = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.getStream(
        organizationId,
        workspaceId || '',
        req.params.streamId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public ingestStream = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.ingestStream(
        organizationId,
        workspaceId || '',
        req.params.streamId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public markIrrelevant = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ctx = req.tenantContext!;
      const data = await this.listeningService.markIrrelevant(ctx.organizationId, ctx.workspaceId || '', String(req.params.matchId), ctx.userId, req.method === 'DELETE');
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  };

  public sendToInbox = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.sendToInbox(
        organizationId,
        workspaceId || '',
        req.params.matchId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createStream = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.createStream(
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

  public getFeed = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.getFeed(organizationId, workspaceId || '', req.query as any);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public listAlerts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.listAlerts(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createAlert = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.listeningService.createAlert(
        organizationId,
        workspaceId || '',
        req.body
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };
}
