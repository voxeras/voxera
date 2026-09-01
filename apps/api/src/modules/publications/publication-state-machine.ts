import { IPublicationDocument } from '../../database/models/publication.model';
import { PublicationStatusHistoryModel } from '../../database/models/publication-status-history.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { ConflictError } from '../../common/errors/conflict-error';
import {
  isValidPublicationStatusTransition,
  EVENT_TYPES,
} from '@voxera/constants';
import type { PublicationStatus } from '@voxera/types';
import { v4 as uuidv4 } from 'uuid';

export interface StateTransitionContext {
  source: 'user' | 'scheduler' | 'worker' | 'reconciliation' | 'system';
  actorId?: string | null;
  reason?: string | null;
  correlationId?: string | null;
  extraPayload?: Record<string, unknown>;
}

export class PublicationStateMachine {
  /**
   * Authoritative transition handler for Publications.
   * Enforces transition rules, records status history, and emits domain outbox events.
   */
  static async transition(
    publication: IPublicationDocument,
    nextStatus: PublicationStatus,
    context: StateTransitionContext
  ): Promise<IPublicationDocument> {
    const previousStatus = publication.status;

    if (previousStatus === nextStatus) {
      return publication;
    }

    if (!isValidPublicationStatusTransition(previousStatus, nextStatus)) {
      throw new ConflictError(
        `Invalid publication status transition from '${previousStatus}' to '${nextStatus}'`
      );
    }

    // 1. Update status on publication document
    publication.status = nextStatus;
    await publication.save();

    // 2. Record immutable status audit history
    await PublicationStatusHistoryModel.create({
      publicationId: publication._id.toString(),
      organizationId: publication.organizationId,
      workspaceId: publication.workspaceId,
      previousStatus,
      nextStatus,
      source: context.source,
      actorId: context.actorId || null,
      reason: context.reason || null,
      correlationId: context.correlationId || null,
    });

    // 3. Map status to domain outbox event
    const eventType = this.resolveOutboxEventType(nextStatus);
    if (eventType) {
      await OutboxEventModel.create({
        eventType,
        payload: {
          publicationId: publication._id.toString(),
          contentItemId: publication.contentItemId,
          previousStatus,
          status: nextStatus,
          provider: publication.provider,
          ...(context.extraPayload || {}),
        },
        metadata: {
          eventId: uuidv4(),
          correlationId: context.correlationId || uuidv4(),
          causationId: null,
          source: `voxera-${context.source}`,
          organizationId: publication.organizationId,
          workspaceId: publication.workspaceId,
          userId: context.actorId || undefined,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });
    }

    return publication;
  }

  private static resolveOutboxEventType(status: PublicationStatus): string | null {
    switch (status) {
      case 'scheduled':
        return EVENT_TYPES.PUBLICATION.SCHEDULED;
      case 'publishing':
        return EVENT_TYPES.PUBLICATION.PUBLISH_STARTED;
      case 'published':
        return EVENT_TYPES.PUBLICATION.PUBLISH_SUCCEEDED;
      case 'failed':
        return EVENT_TYPES.PUBLICATION.PUBLISH_FAILED;
      case 'retrying':
        return EVENT_TYPES.PUBLICATION.RETRY_SCHEDULED;
      case 'cancelled':
        return EVENT_TYPES.PUBLICATION.CANCELLED;
      case 'ready':
        return EVENT_TYPES.PUBLICATION.READY;
      default:
        return null;
    }
  }
}
