import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { publicationService } from './publication.service';
import { publishingService } from '../publishing/publishing.service';
import { publicationSchedulerService } from '../publishing/publication-scheduler.service';
import { insightsService } from '../analytics/insights.service';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { PublicationModel } from '../../database/models/publication.model';

export class PublicationController extends BaseController {
  async create(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { contentId } = req.params;
      const result = await publicationService.createPublication(
        req.user.id,
        req.tenantContext,
        contentId,
        req.body
      );
      this.created(res, result);
    } catch (error) {
      next(error);
    }
  }

  async list(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const query = {
        ...req.query,
        contentItemId: req.params.contentId || req.query.contentItemId,
      };

      const result = await publicationService.listPublications(
        req.tenantContext,
        query as any
      );
      this.ok(res, result.items, {
        pagination: {
          limit: Number(req.query.limit) || 25,
          hasMore: result.hasMore,
          nextCursor: result.nextCursor || undefined,
          total: result.total,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const result = await publicationService.getPublicationById(
        req.tenantContext,
        publicationId
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async update(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const result = await publicationService.updatePublication(
        req.user.id,
        req.tenantContext,
        publicationId,
        req.body
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async delete(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      await publicationService.deletePublication(
        req.user.id,
        req.tenantContext,
        publicationId
      );
      this.ok(res, { message: 'Publication successfully deleted' });
    } catch (error) {
      next(error);
    }
  }

  async validate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const result = await publicationService.validatePublication(
        req.tenantContext,
        publicationId
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async preview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const result = await publicationService.previewPublication(
        req.tenantContext,
        publicationId
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async duplicate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const { targetSocialProviderAccountId } = req.body;

      const result = await publicationService.duplicatePublication(
        req.user.id,
        req.tenantContext,
        publicationId,
        targetSocialProviderAccountId
      );
      this.created(res, result);
    } catch (error) {
      next(error);
    }
  }

  async bulkValidate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationIds } = req.body;
      const results = await publicationService.bulkValidate(
        req.tenantContext,
        publicationIds
      );
      this.ok(res, results);
    } catch (error) {
      next(error);
    }
  }

  // ============================================================================
  // PHASE 6 PUBLISHING & SCHEDULING CONTROLLER ACTIONS
  // ============================================================================

  async publishImmediately(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const result = await publishingService.executePublish(publicationId, {
        correlationId: req.tenantContext.requestId,
        actorId: req.user.id,
      });

      this.ok(res, {
        success: result.success,
        publication: result.publication,
        attemptId: result.attempt._id.toString(),
      });
    } catch (error) {
      next(error);
    }
  }

  async schedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const publication = await publicationSchedulerService.schedulePublication(
        req.user.id,
        req.tenantContext,
        publicationId,
        req.body
      );
      this.ok(res, publication);
    } catch (error) {
      next(error);
    }
  }

  async reschedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const publication = await publicationSchedulerService.reschedulePublication(
        req.user.id,
        req.tenantContext,
        publicationId,
        req.body
      );
      this.ok(res, publication);
    } catch (error) {
      next(error);
    }
  }

  async cancel(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const publication = await publicationSchedulerService.cancelPublication(
        req.user.id,
        req.tenantContext,
        publicationId,
        req.body?.reason
      );
      this.ok(res, publication);
    } catch (error) {
      next(error);
    }
  }

  async getAttempts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const attempts = await publishingService.getPublicationAttempts(
        req.tenantContext,
        publicationId
      );
      this.ok(res, attempts);
    } catch (error) {
      next(error);
    }
  }

  async getInsights(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { publicationId } = req.params;
      const result = await insightsService.getPublicationInsights(req.tenantContext, publicationId);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async emergencyPause(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const result = await PublicationModel.updateMany(
        { organizationId, workspaceId, status: { $in: ['scheduled', 'ready'] }, deletedAt: null },
        { $set: { status: 'paused' } }
      );
      this.ok(res, {
        success: true,
        pausedCount: result.modifiedCount,
        message:
          'Scheduled and ready posts are paused. In-flight sends that already left the worker may still finish.',
      });
    } catch (error) {
      next(error);
    }
  }

  async resumeAll(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const scheduled = await PublicationModel.updateMany(
        { organizationId, workspaceId, status: 'paused', scheduledAtUtc: { $ne: null }, deletedAt: null },
        { $set: { status: 'scheduled' } }
      );
      const ready = await PublicationModel.updateMany(
        { organizationId, workspaceId, status: 'paused', scheduledAtUtc: null, deletedAt: null },
        { $set: { status: 'ready' } }
      );
      this.ok(res, { success: true, resumedCount: scheduled.modifiedCount + ready.modifiedCount });
    } catch (error) {
      next(error);
    }
  }

  async retry(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { publicationId } = req.params;
      const result = await publishingService.manualRetry(
        req.user.id,
        req.tenantContext,
        publicationId,
        req.body?.reason
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getCalendar(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const publications = await publicationSchedulerService.getCalendar(
        req.tenantContext,
        req.query as any
      );
      this.ok(res, publications);
    } catch (error) {
      next(error);
    }
  }
}

export const publicationController = new PublicationController();
