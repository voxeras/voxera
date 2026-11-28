import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { IntegrationsService } from './integrations.service';

export class IntegrationsController extends BaseController {
  constructor(private readonly integrationsService: IntegrationsService = new IntegrationsService()) {
    super();
  }

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.integrationsService.listIntegrations(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public toggle = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const { integrationId } = req.params;
      const { enabled } = req.body;
      const data = await this.integrationsService.toggleIntegration(
        organizationId,
        workspaceId || '',
        integrationId,
        Boolean(enabled)
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public testSend = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await this.integrationsService.testSend(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.params.integrationId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public setEvents = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await this.integrationsService.setEvents(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.params.integrationId,
        Array.isArray(req.body.events) ? req.body.events : []
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public shopifyProducts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await this.integrationsService.shopifyProducts(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || ''
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public dropboxFiles = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await this.integrationsService.dropboxFiles(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || ''
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public dropboxImport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await this.integrationsService.dropboxImport(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id,
        req.tenantContext,
        String(req.body.path || '')
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public save = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.integrationsService.saveDestination(
        organizationId,
        workspaceId || '',
        req.params.integrationId,
        String(req.body.destination || ''),
        typeof req.body.signingSecret === 'string' ? req.body.signingSecret : undefined,
        req.body.fields && typeof req.body.fields === 'object' ? (req.body.fields as Record<string, string>) : undefined
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
