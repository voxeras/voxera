import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { campaignService } from './campaign.service';

export class CampaignController extends BaseController {
  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await campaignService.list(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || ''
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await campaignService.create(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id,
        req.body
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public remove = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await campaignService.remove(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.params.campaignId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
