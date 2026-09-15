import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { AnalyticsService } from './analytics.service';
import { insightsService } from './insights.service';

export class AnalyticsController extends BaseController {
  constructor(private readonly analyticsService: AnalyticsService = new AnalyticsService()) {
    super();
  }

  public getOverview = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.analyticsService.getOverview(organizationId, workspaceId || '', req.query);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getChannels = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.analyticsService.getChannels(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getContent = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.analyticsService.getContent(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getLatestPosts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await insightsService.getLatestPublishedInsights(
        req.tenantContext,
        typeof req.query.provider === 'string' ? req.query.provider : undefined
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getAudience = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.analyticsService.getAudience(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
