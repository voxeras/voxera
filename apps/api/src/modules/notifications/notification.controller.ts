import { Request, Response, NextFunction } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { NotificationService } from './notification.service';
import { sseService } from './sse.service';

export class NotificationController extends BaseController {
  constructor(private readonly notificationService: NotificationService = new NotificationService()) {
    super();
  }

  /**
   * SSE Stream endpoint for real-time notifications.
   * GET /api/v1/notifications/stream
   */
  public stream = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { organizationId, workspaceId } = req.tenantContext;
      const userId = req.user.id;
      const clientId = uuidv4();

      // Set headers for Server-Sent Events
      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no'); // Disable proxy buffering (Nginx, Cloudflare)
      res.flushHeaders?.();

      const client = sseService.addClient(clientId, userId, organizationId, res, workspaceId || undefined);

      // Send initial handshake event
      res.write(`event: connected\ndata: ${JSON.stringify({ clientId, userId, organizationId, timestamp: new Date().toISOString() })}\n\n`);

      // Clean up when client disconnects
      req.on('close', () => {
        sseService.removeClient(client);
      });
    } catch (err) {
      next(err);
    }
  };

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.notificationService.listNotifications(organizationId, req.user.id, req.query as any);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public markAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { notificationId } = req.params;
      const data = await this.notificationService.markAsRead(organizationId, req.user.id, notificationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public markAllAsRead = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.notificationService.markAllAsRead(organizationId, req.user.id);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getUnreadCount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.notificationService.getUnreadCount(organizationId, req.user.id);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getPreferences = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.notificationService.getPreferences(organizationId, req.user.id);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public updatePreferences = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.notificationService.updatePreferences(organizationId, req.user.id, req.body);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
