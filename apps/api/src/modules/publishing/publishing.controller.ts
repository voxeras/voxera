import { Request, Response } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { publishingService } from './publishing.service';
import { publicationSchedulerService } from './publication-scheduler.service';
import { importScheduledPosts } from './schedule-import';
import { PublicationModel } from '../../database/models/publication.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';

export class PublishingController extends BaseController {
  async importSchedule(req: Request, res: Response): Promise<void> {
    if (!req.user) throw new UnauthorizedError('Authentication required');
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const result = await importScheduledPosts(req.user.id, req.tenantContext, req.body);
    this.ok(res, result);
  }

  async publishImmediately(req: Request, res: Response): Promise<void> {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const tenantContext = req.tenantContext;
    const { publicationId } = req.params;

    const publication = await PublicationModel.findOne({
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!publication) {
      throw new NotFoundError('Publication not found');
    }

    const result = await publishingService.executePublish(publicationId, {
      correlationId: tenantContext.requestId,
      actorId: tenantContext.userId,
    });

    this.ok(res, {
      success: result.success,
      publication: result.publication,
      attemptId: result.attempt._id.toString(),
    });
  }

  async schedule(req: Request, res: Response): Promise<void> {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const tenantContext = req.tenantContext;
    const { publicationId } = req.params;

    const publication = await publicationSchedulerService.schedulePublication(
      tenantContext.userId,
      tenantContext,
      publicationId,
      req.body
    );

    this.ok(res, publication);
  }

  async reschedule(req: Request, res: Response): Promise<void> {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const tenantContext = req.tenantContext;
    const { publicationId } = req.params;

    const publication = await publicationSchedulerService.reschedulePublication(
      tenantContext.userId,
      tenantContext,
      publicationId,
      req.body
    );

    this.ok(res, publication);
  }

  async cancel(req: Request, res: Response): Promise<void> {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const tenantContext = req.tenantContext;
    const { publicationId } = req.params;

    const publication = await publicationSchedulerService.cancelPublication(
      tenantContext.userId,
      tenantContext,
      publicationId,
      req.body?.reason
    );

    this.ok(res, publication);
  }

  async getAttempts(req: Request, res: Response): Promise<void> {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const tenantContext = req.tenantContext;
    const { publicationId } = req.params;

    const attempts = await publishingService.getPublicationAttempts(
      tenantContext,
      publicationId
    );

    this.ok(res, attempts);
  }

  async retry(req: Request, res: Response): Promise<void> {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const tenantContext = req.tenantContext;
    const { publicationId } = req.params;

    const result = await publishingService.manualRetry(
      tenantContext.userId,
      tenantContext,
      publicationId,
      req.body?.reason
    );

    this.ok(res, result);
  }

  async getCalendar(req: Request, res: Response): Promise<void> {
    if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
    const tenantContext = req.tenantContext;

    const publications = await publicationSchedulerService.getCalendar(
      tenantContext,
      req.query as any
    );

    this.ok(res, publications);
  }
}

export const publishingController = new PublishingController();
