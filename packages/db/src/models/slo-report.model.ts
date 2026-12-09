import mongoose, { Schema, Document } from 'mongoose';

/** A finished month's SLO results, saved on the 1st of the next month by the admin API. */
export interface ISloReportDocument extends Document {
  month: string;
  results: Record<string, unknown>[];
  metCount: number;
  missedCount: number;
  computedAt: Date;
}

const SloReportSchema = new Schema<ISloReportDocument>(
  {
    month: { type: String, required: true, unique: true },
    results: { type: Schema.Types.Mixed, default: [] },
    metCount: { type: Number, default: 0 },
    missedCount: { type: Number, default: 0 },
    computedAt: { type: Date, required: true },
  },
  { collection: 'slo_reports' }
);

export const SloReportModel = mongoose.model<ISloReportDocument>('SloReport', SloReportSchema);
