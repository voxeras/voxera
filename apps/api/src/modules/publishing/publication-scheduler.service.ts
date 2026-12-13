import { PublicationModel, IPublicationDocument } from '@voxera/db/models/publication.model';
import { ContentItemModel } from '@voxera/db/models/content-item.model';
import { PublicationStateMachine } from '../publications/publication-state-machine';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { ConflictError } from '../../common/errors/conflict-error';
import { EVENT_TYPES } from '@voxera/constants';
import type { TenantContext } from '@voxera/types';
import type {
  SchedulePublicationInput,
  ReschedulePublicationInput,
  PublicationCalendarQueryInput,
} from '@voxera/validation';
import { v4 as uuidv4 } from 'uuid';

export class PublicationSchedulerService {
  /**
   * Schedules a publication for a future datetime with IANA timezone awareness and content version binding.
   */
  async schedulePublication(
    userId: string,
    tenantContext: TenantContext,
    publicationId: string,
    input: SchedulePublicationInput
  ): Promise<IPublicationDocument> {
    const publication = await PublicationModel.findOne({
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!publication) {
      throw new NotFoundError('Publication not found');
    }

    const contentItem = await ContentItemModel.findById(publication.contentItemId);
    if (!contentItem || contentItem.deletedAt) {
      throw new NotFoundError('Associated content item not found');
    }

    // Content Approval Rule: Content must be in approved, ready, or draft with valid validation
    if (contentItem.status === 'in_review') {
      throw new ConflictError('Cannot schedule publication while content item is undergoing review');
    }

    if (publication.status === 'invalid') {
      throw new ConflictError('Cannot schedule publication with capability validation errors');
    }

    const scheduledDate = new Date(input.scheduledAt);
    if (isNaN(scheduledDate.getTime())) {
      throw new BadRequestError('Invalid scheduled date');
    }

    // Version Invariant: Bind permanently to the current version
    publication.scheduledContentVersion = contentItem.currentVersion;
    publication.scheduledAtUtc = scheduledDate;
    publication.timezone = input.timezone || 'UTC';
    publication.originalLocalDateTime = input.scheduledAt.toISOString();
    publication.dispatchState = 'pending';
    publication.dispatchClaimedAt = null;
    publication.dispatchClaimedBy = null;
    publication.updatedBy = userId;

    await publication.save();

    await PublicationStateMachine.transition(publication, 'scheduled', {
      source: 'user',
      actorId: userId,
      reason: 'Scheduled for future publication',
      correlationId: tenantContext.requestId,
      extraPayload: {
        scheduledAtUtc: scheduledDate,
        timezone: publication.timezone,
        scheduledContentVersion: publication.scheduledContentVersion,
      },
    });

    return publication;
  }

  /**
   * Reschedules an already scheduled or failed publication.
   */
  async reschedulePublication(
    userId: string,
    tenantContext: TenantContext,
    publicationId: string,
    input: ReschedulePublicationInput
  ): Promise<IPublicationDocument> {
    const publication = await PublicationModel.findOne({
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!publication) {
      throw new NotFoundError('Publication not found');
    }

    if (publication.status === 'publishing') {
      throw new ConflictError('Cannot reschedule publication currently in publishing execution');
    }

    const contentItem = await ContentItemModel.findById(publication.contentItemId);
    if (!contentItem || contentItem.deletedAt) {
      throw new NotFoundError('Associated content item not found');
    }

    const scheduledDate = new Date(input.scheduledAt);
    if (isNaN(scheduledDate.getTime())) {
      throw new BadRequestError('Invalid scheduled date');
    }

    publication.scheduledContentVersion = contentItem.currentVersion;
    publication.scheduledAtUtc = scheduledDate;
    if (input.timezone) publication.timezone = input.timezone;
    publication.originalLocalDateTime = input.scheduledAt.toISOString();
    publication.dispatchState = 'pending';
    publication.dispatchClaimedAt = null;
    publication.dispatchClaimedBy = null;
    publication.updatedBy = userId;
    await publication.save();

    if (publication.status !== 'scheduled') {
      await PublicationStateMachine.transition(publication, 'scheduled', {
        source: 'user',
        actorId: userId,
        reason: 'Rescheduled publication',
        correlationId: tenantContext.requestId,
      });
    }

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.PUBLICATION.RESCHEDULED,
      payload: {
        publicationId: publication._id.toString(),
        scheduledAtUtc: scheduledDate,
        timezone: publication.timezone,
      },
      metadata: {
        eventId: uuidv4(),
        correlationId: tenantContext.requestId,
        causationId: null,
        source: 'voxera-api',
        organizationId: publication.organizationId,
        workspaceId: publication.workspaceId,
        userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return publication;
  }

  /**
   * Cancels a scheduled or retrying publication.
   */
  async cancelPublication(
    userId: string,
    tenantContext: TenantContext,
    publicationId: string,
    reason?: string
  ): Promise<IPublicationDocument> {
    const publication = await PublicationModel.findOne({
      _id: publicationId,
      organizationId: tenantContext.organizationId,
      deletedAt: null,
    });

    if (!publication) {
      throw new NotFoundError('Publication not found');
    }

    if (publication.status === 'publishing') {
      throw new ConflictError(
        'Publication request is already in progress with the social provider and cannot be cancelled'
      );
    }

    if (publication.status === 'published') {
      throw new ConflictError('Cannot cancel an already published publication');
    }

    publication.dispatchState = 'completed';
    publication.updatedBy = userId;
    await publication.save();

    await PublicationStateMachine.transition(publication, 'cancelled', {
      source: 'user',
      actorId: userId,
      reason: reason || 'Cancelled by user',
      correlationId: tenantContext.requestId,
    });

    return publication;
  }

  /**
   * Atomically claims due publications for dispatch by the background scheduler worker.
   */
  async claimDuePublications(
    claimLimit = 50,
    workerId = 'scheduler-worker-1'
  ): Promise<IPublicationDocument[]> {
    const now = new Date();

    const dueCandidates = await PublicationModel.find({
      status: 'scheduled',
      scheduledAtUtc: { $lte: now },
      dispatchState: 'pending',
      deletedAt: null,
    })
      .limit(claimLimit)
      .exec();

    const claimedList: IPublicationDocument[] = [];

    for (const candidate of dueCandidates) {
      // Atomic compare-and-swap claim
      const claimed = await PublicationModel.findOneAndUpdate(
        {
          _id: candidate._id,
          status: 'scheduled',
          dispatchState: 'pending',
        },
        {
          $set: {
            dispatchState: 'claimed',
            dispatchClaimedAt: new Date(),
            dispatchClaimedBy: workerId,
          },
        },
        { returnDocument: 'after' }
      );

      if (claimed) {
        claimedList.push(claimed);

        // Emit outbox claim event
        await OutboxEventModel.create({
          eventType: EVENT_TYPES.PUBLICATION.DISPATCH_CLAIMED,
          payload: {
            publicationId: claimed._id.toString(),
            claimedBy: workerId,
          },
          metadata: {
            eventId: uuidv4(),
            correlationId: `sched_${Date.now()}`,
            causationId: null,
            source: 'voxera-scheduler',
            organizationId: claimed.organizationId,
            workspaceId: claimed.workspaceId,
            timestamp: new Date(),
          },
          deliveryStatus: 'pending',
        });
      }
    }

    return claimedList;
  }

  /**
   * Recovers stale claims where a worker claimed a publication but crashed before queueing.
   */
  async recoverStaleClaims(staleThresholdMs = 300000): Promise<number> {
    const staleCutoff = new Date(Date.now() - staleThresholdMs);

    const result = await PublicationModel.updateMany(
      {
        status: 'scheduled',
        dispatchState: 'claimed',
        dispatchClaimedAt: { $lte: staleCutoff },
        deletedAt: null,
      },
      {
        $set: {
          dispatchState: 'pending',
          dispatchClaimedAt: null,
          dispatchClaimedBy: null,
        },
      }
    );

    return result.modifiedCount;
  }

  /**
   * Calendar query for workspace publication planning view.
   */
  async getCalendar(
    tenantContext: TenantContext,
    query: PublicationCalendarQueryInput
  ): Promise<IPublicationDocument[]> {
    const filter: Record<string, unknown> = {
      organizationId: tenantContext.organizationId,
      deletedAt: null,
      $or: [
        { scheduledAtUtc: { $gte: query.from, $lte: query.to } },
        { publishedAt: { $gte: query.from, $lte: query.to } },
      ],
    };

    if (tenantContext.workspaceId) filter.workspaceId = tenantContext.workspaceId;
    if (query.provider) filter.provider = query.provider;
    if (query.status) filter.status = query.status;
    if (query.campaignId || query.label) {
      const contentFilter: Record<string, unknown> = {
        organizationId: tenantContext.organizationId,
        ...(tenantContext.workspaceId ? { workspaceId: tenantContext.workspaceId } : {}),
        deletedAt: null,
      };
      if (query.campaignId) contentFilter.campaignId = query.campaignId;
      if (query.label) contentFilter.labels = query.label;
      const items = await ContentItemModel.find(contentFilter).select('_id');
      filter.contentItemId = { $in: items.map((item) => item._id.toString()) };
    }

    return PublicationModel.find(filter).sort({ scheduledAtUtc: 1 }).exec();
  }
}

export const publicationSchedulerService = new PublicationSchedulerService();
