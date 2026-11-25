import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { AnalyticsService } from './analytics.service';
import { insightsService } from './insights.service';
import { AnalyticsMetricModel } from '../../database/models/analytics-metric.model';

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

  public getSuggestedHour = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const accountId = typeof req.query.socialProviderAccountId === 'string' ? req.query.socialProviderAccountId : '';
      const scores = new Map<number, number>();
      if (accountId) {
        const metrics = await AnalyticsMetricModel.find({
          organizationId: req.tenantContext.organizationId,
          socialProviderAccountId: accountId,
          deletedAt: null,
        })
          .sort({ collectedAt: -1 })
          .limit(12)
          .lean();
        for (const metric of metrics) {
          collectHourScores((metric as { payload?: unknown }).payload, scores);
        }
      }
      let hour = 10;
      let best = -1;
      for (const [candidate, score] of scores) {
        if (score > best) {
          best = score;
          hour = candidate;
        }
      }
      this.ok(res, {
        hour,
        reason:
          best > 0
            ? `Suggested ${hour}:00 from the hour with the highest reach in cached insights.`
            : 'Suggested 10:00. Cached insights do not have an hourly reach breakdown yet.',
      });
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

function collectHourScores(payload: unknown, scores: Map<number, number>) {
  const visit = (value: unknown) => {
    if (!value || typeof value !== 'object') return;
    if (Array.isArray(value)) {
      value.forEach(visit);
      return;
    }
    const row = value as Record<string, unknown>;
    const endTime = typeof row.end_time === 'string' ? row.end_time : typeof row.timestamp === 'string' ? row.timestamp : '';
    const explicitHour = Number(row.hour);
    const hour = Number.isFinite(explicitHour)
      ? explicitHour
      : endTime
        ? new Date(endTime).getUTCHours()
        : NaN;
    const reach = Number(row.reach ?? row.value ?? row.impressions ?? row.views ?? 0);
    if (hour >= 0 && hour <= 23 && Number.isFinite(reach) && reach > 0) {
      scores.set(hour, (scores.get(hour) || 0) + reach);
    }
    for (const nested of Object.values(row)) {
      if (nested && typeof nested === 'object') visit(nested);
    }
  };
  visit(payload);
}
