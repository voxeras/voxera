import mongoose, { Schema, Document } from 'mongoose';

/**
 * What a vendor's own API says we used this month, pulled automatically, next to what Voxera
 * metered. A large gap means our metering (and so our forecast) or the vendor's bill is off.
 */
export interface IVendorReportedUsageDocument extends Document {
  vendorId: string;
  /** YYYY-MM the numbers belong to (the vendor's billing period, as close as it reports). */
  month: string;
  fetchedAt: Date;
  /** The vendor's unit, e.g. "posts read", "tokens", "credits". */
  unit: string;
  used: number | null;
  limit: number | null;
  remaining: number | null;
  /** Our metered count of the comparable unit for the same month. */
  ourUnits: number | null;
  /** |used − ours| / used, in percent, when both are known. */
  gapPercent: number | null;
  error: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const VendorReportedUsageSchema = new Schema<IVendorReportedUsageDocument>(
  {
    vendorId: { type: String, required: true },
    month: { type: String, required: true },
    fetchedAt: { type: Date, required: true },
    unit: { type: String, default: '' },
    used: { type: Number, default: null },
    limit: { type: Number, default: null },
    remaining: { type: Number, default: null },
    ourUnits: { type: Number, default: null },
    gapPercent: { type: Number, default: null },
    error: { type: String, default: null },
  },
  { timestamps: true, collection: 'vendor_reported_usage' }
);

VendorReportedUsageSchema.index({ vendorId: 1, month: 1 }, { unique: true });

export const VendorReportedUsageModel = mongoose.model<IVendorReportedUsageDocument>('VendorReportedUsage', VendorReportedUsageSchema);
