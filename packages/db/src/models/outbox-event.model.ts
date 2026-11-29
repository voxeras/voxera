import mongoose, { Schema, Document } from 'mongoose';
import type { OutboxEvent } from '@voxera/types';

export interface IOutboxEvent extends Document, Omit<OutboxEvent, '_id'> {}

const OutboxEventSchema = new Schema<IOutboxEvent>(
  {
    eventType: { type: String, required: true },
    payload: { type: Schema.Types.Mixed, required: true },
    metadata: {
      eventId: { type: String, required: true },
      correlationId: { type: String, required: true },
      causationId: { type: String, default: null },
      source: { type: String, required: true },
      organizationId: { type: String, required: true },
      workspaceId: { type: String, default: null },
      userId: { type: String, default: null },
      timestamp: { type: Date, required: true },
    },
    deliveryStatus: {
      type: String,
      enum: ['pending', 'dispatching', 'delivered', 'failed', 'dead_letter'],
      default: 'pending',
    },
    dispatchAttempts: { type: Number, default: 0 },
    lastDispatchAttemptAt: { type: Date, default: null },
    lastDispatchError: { type: String, default: null },
    deliveredAt: { type: Date, default: null },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

OutboxEventSchema.index({ deliveryStatus: 1, createdAt: 1 });
OutboxEventSchema.index({ 'metadata.eventId': 1 }, { unique: true });
OutboxEventSchema.index({ 'metadata.correlationId': 1 });
OutboxEventSchema.index({ eventType: 1, createdAt: -1 });

export const OutboxEventModel = mongoose.model<IOutboxEvent>('outbox_event', OutboxEventSchema);
