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
}
