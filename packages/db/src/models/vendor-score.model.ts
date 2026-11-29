import mongoose, { Schema, Document } from 'mongoose';

/** Monthly scorecard for a vendor: computed numbers plus the team's own rating and note. */
export interface IVendorScoreDocument extends Document {
  vendorId: string;
  month: string; // YYYY-MM
  reliability: number | null;
  quality: number | null;
  value: number | null;
  score: number | null;
  metrics: Record<string, unknown>;
  staffRating: number | null;
  staffNote: string;
  ratedByEmail: string | null;
}

const VendorScoreSchema = new Schema<IVendorScoreDocument>(
  {
    vendorId: { type: String, required: true },
    month: { type: String, required: true },
    reliability: { type: Number, default: null },
    quality: { type: Number, default: null },
    value: { type: Number, default: null },
    score: { type: Number, default: null },
    metrics: { type: Schema.Types.Mixed, default: {} },
    staffRating: { type: Number, default: null, min: 1, max: 5 },
    staffNote: { type: String, default: '' },
    ratedByEmail: { type: String, default: null },
  },
  { timestamps: true, collection: 'vendor_scores' }
);

VendorScoreSchema.index({ vendorId: 1, month: 1 }, { unique: true });

export const VendorScoreModel = mongoose.model<IVendorScoreDocument>('VendorScore', VendorScoreSchema);
