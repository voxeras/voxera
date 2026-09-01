import mongoose, { Schema, Document } from 'mongoose';

export interface IProcessedEvent extends Document {
  eventId: string;
  consumerName: string;
  processedAt: Date;
  createdAt: Date;
}

const ProcessedEventSchema = new Schema<IProcessedEvent>(
  {
    eventId: { type: String, required: true },
    consumerName: { type: String, required: true },
    processedAt: { type: Date, default: Date.now },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ProcessedEventSchema.index({ eventId: 1, consumerName: 1 }, { unique: true });
ProcessedEventSchema.index({ createdAt: 1 }, { expireAfterSeconds: 30 * 24 * 60 * 60 }); // 30 days TTL

export const ProcessedEventModel = mongoose.model<IProcessedEvent>('processed_event', ProcessedEventSchema);
