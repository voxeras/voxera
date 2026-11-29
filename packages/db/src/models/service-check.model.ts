import mongoose, { Schema, Document } from 'mongoose';

export const STATUS_COMPONENTS = ['api', 'web', 'publishing', 'inbox', 'database', 'queue'] as const;
export type StatusComponent = (typeof STATUS_COMPONENTS)[number];
export type ComponentState = 'operational' | 'degraded' | 'outage';

/** One minute's health of one public-facing component. Feeds the status page and uptime. */
export interface IServiceCheckDocument extends Document {
  component: StatusComponent;
  state: ComponentState;
  latencyMs: number | null;
  detail?: string;
  checkedAt: Date;
}

const ServiceCheckSchema = new Schema<IServiceCheckDocument>(
  {
    component: { type: String, enum: STATUS_COMPONENTS as unknown as string[], required: true },
    state: { type: String, enum: ['operational', 'degraded', 'outage'], required: true },
    latencyMs: { type: Number, default: null },
    detail: { type: String },
    checkedAt: { type: Date, required: true },
  },
  { collection: 'service_checks' }
);

ServiceCheckSchema.index({ component: 1, checkedAt: -1 });
// Keep 100 days: enough for 90-day uptime.
ServiceCheckSchema.index({ checkedAt: 1 }, { expireAfterSeconds: 100 * 86_400 });

export const ServiceCheckModel = mongoose.model<IServiceCheckDocument>('ServiceCheck', ServiceCheckSchema);
