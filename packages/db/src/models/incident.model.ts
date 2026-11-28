import mongoose, { Schema, Document, Types } from 'mongoose';
import type { StatusComponent } from './service-check.model';

export const INCIDENT_STATUSES = ['investigating', 'identified', 'monitoring', 'resolved'] as const;
export type IncidentStatus = (typeof INCIDENT_STATUSES)[number];
export const INCIDENT_IMPACTS = ['minor', 'major', 'critical'] as const;
export type IncidentImpact = (typeof INCIDENT_IMPACTS)[number];

export interface IIncidentUpdate {
  status: IncidentStatus;
  body: string;
  at: Date;
  byEmail: string;
}

/** A public incident, written by staff in the admin console and shown on the status page. */
export interface IIncidentDocument extends Document {
  title: string;
  impact: IncidentImpact;
  status: IncidentStatus;
  components: StatusComponent[];
  updates: IIncidentUpdate[];
  startedAt: Date;
  resolvedAt: Date | null;
  createdByStaffId: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const IncidentSchema = new Schema<IIncidentDocument>(
  {
    title: { type: String, required: true, maxlength: 160, trim: true },
    impact: { type: String, enum: INCIDENT_IMPACTS as unknown as string[], required: true },
    status: { type: String, enum: INCIDENT_STATUSES as unknown as string[], required: true },
    components: { type: [String], default: [] },
    updates: [
      {
        _id: false,
        status: { type: String, enum: INCIDENT_STATUSES as unknown as string[], required: true },
        body: { type: String, required: true, maxlength: 4000 },
        at: { type: Date, required: true },
        byEmail: { type: String, required: true },
      },
    ],
    startedAt: { type: Date, required: true },
    resolvedAt: { type: Date, default: null },
    createdByStaffId: { type: Schema.Types.ObjectId, ref: 'StaffUser', required: true },
  },
  { timestamps: true, collection: 'incidents' }
);

IncidentSchema.index({ startedAt: -1 });
IncidentSchema.index({ status: 1 });

export const IncidentModel = mongoose.model<IIncidentDocument>('Incident', IncidentSchema);
