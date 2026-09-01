import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { DeveloperService } from './developer.service';

export class DeveloperController extends BaseController {
  constructor(private readonly developerService: DeveloperService = new DeveloperService()) {
    super();
  }

  public listApiKeys = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.developerService.listApiKeys(organizationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createApiKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.developerService.createApiKey(organizationId, req.user.id, req.body);
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public deleteApiKey = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { apiKeyId } = req.params;
      const data = await this.developerService.deleteApiKey(organizationId, apiKeyId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public listWebhooks = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.developerService.listWebhooks(organizationId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createWebhook = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.developerService.createWebhook(organizationId, req.body);
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public deleteWebhook = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { webhookId } = req.params;
      const data = await this.developerService.deleteWebhook(organizationId, webhookId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
