import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { adsService } from './ads.service';

export class AdsController extends BaseController {
  public listAccounts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.listAccounts(req.tenantContext.organizationId, req.tenantContext.workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public saveAccount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.saveAccount(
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

  public removeAccount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.removeAccount(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.params.accountId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public listCampaigns = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.listCampaigns(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        typeof req.query.sourceId === 'string' ? req.query.sourceId : undefined
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createCampaign = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.createCampaign(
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

  public enableCampaign = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.enableCampaign(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.params.campaignId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getInsights = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.getInsights(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.params.campaignId
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public pauseCampaign = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await adsService.pauseCampaign(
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
