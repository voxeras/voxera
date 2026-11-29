import mongoose, { Schema, Document } from 'mongoose';

/**
 * Daily totals per vendor and organization: billable units, estimated cost, call health and
 * outcome events. One document per (vendor, organization, day), updated with $inc.
 * organizationId "_platform" holds calls not tied to one organization.
 */
export interface IVendorUsageDocument extends Document {
  vendorId: string;
  organizationId: string;
  day: string; // YYYY-MM-DD (UTC)
  month: string; // YYYY-MM
  units: Record<string, number>;
  outcomes: Record<string, number>;
  costUsd: number;
  calls: number;
  failures: number;
  latencyMsTotal: number;
}

const VendorUsageSchema = new Schema<IVendorUsageDocument>(
  {
    vendorId: { type: String, required: true },
    organizationId: { type: String, required: true },
    day: { type: String, required: true },
    month: { type: String, required: true },
    units: { type: Schema.Types.Mixed, default: {} },
    outcomes: { type: Schema.Types.Mixed, default: {} },
    costUsd: { type: Number, default: 0 },
    calls: { type: Number, default: 0 },
    failures: { type: Number, default: 0 },
    latencyMsTotal: { type: Number, default: 0 },
  },
  { timestamps: true, collection: 'vendor_usage_daily' }
);

VendorUsageSchema.index({ vendorId: 1, organizationId: 1, day: 1 }, { unique: true });
VendorUsageSchema.index({ vendorId: 1, month: 1 });
VendorUsageSchema.index({ organizationId: 1, month: 1 });

export const VendorUsageModel = mongoose.model<IVendorUsageDocument>('VendorUsage', VendorUsageSchema);
