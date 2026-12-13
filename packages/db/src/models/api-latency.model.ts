import mongoose, { Schema, Document } from 'mongoose';

/** Upper bounds (ms) of the latency histogram buckets; the last bucket is everything slower. */
export const LATENCY_BUCKETS_MS = [25, 50, 100, 200, 300, 400, 500, 750, 1000, 1500, 2000, 3000, 5000, 10000] as const;

/**
 * Request durations for one service and one hour, as a histogram. `counts` maps bucket
 * index ("0"… for each bound, then one overflow bucket) to a count; it's an object, not an
 * array, so `$inc` on `counts.<i>` works on upsert. Use `bucketCounts()` to read it.
 */
export interface IApiLatencyDocument extends Document {
  service: string;
  hour: Date;
  counts: Record<string, number>;
  total: number;
}

/** The counts of one document as an array, one entry per bucket (overflow last). */
export function bucketCounts(counts: Record<string, number> | undefined | null): number[] {
  return Array.from({ length: LATENCY_BUCKETS_MS.length + 1 }, (_, i) => Number(counts?.[String(i)]) || 0);
}

const ApiLatencySchema = new Schema<IApiLatencyDocument>(
  {
    service: { type: String, required: true },
    hour: { type: Date, required: true },
    counts: { type: Schema.Types.Mixed, default: () => ({}) },
    total: { type: Number, default: 0 },
  },
  { collection: 'api_latency' }
);

ApiLatencySchema.index({ service: 1, hour: 1 }, { unique: true });
// Keep 100 days, like the monitor checks.
ApiLatencySchema.index({ hour: 1 }, { expireAfterSeconds: 100 * 86_400 });

export const ApiLatencyModel = mongoose.model<IApiLatencyDocument>('ApiLatency', ApiLatencySchema);
