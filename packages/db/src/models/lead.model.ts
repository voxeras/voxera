import mongoose, { Schema, Document, Types } from 'mongoose';

export const LEAD_STAGES = ['new', 'contacted', 'demo', 'proposal', 'won', 'lost'] as const;
export type LeadStage = (typeof LEAD_STAGES)[number];

/** A sales prospect in the ops CRM. Becomes a customer when linked to an organization. */
export interface ILeadDocument extends Document {
  name: string;
  email: string;
  company?: string;
  countryCode?: string;
  source?: string;
  stage: LeadStage;
  planInterest?: string;
  valueMonthly?: number;
  currency?: string;
  ownerStaffId?: Types.ObjectId;
  ownerEmail?: string;
  nextStepAt?: Date;
  nextStep?: string;
  notes?: string;
  organizationId?: string;
  lostReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

const LeadSchema = new Schema<ILeadDocument>(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    company: { type: String, trim: true, maxlength: 160 },
    countryCode: { type: String, uppercase: true, maxlength: 2 },
    source: { type: String, maxlength: 60 },
    stage: { type: String, enum: LEAD_STAGES as unknown as string[], default: 'new', index: true },
    planInterest: { type: String },
    valueMonthly: { type: Number, min: 0 },
    currency: { type: String, default: 'USD' },
    ownerStaffId: { type: Schema.Types.ObjectId, ref: 'StaffUser', index: true },
    ownerEmail: { type: String },
    nextStepAt: { type: Date },
    nextStep: { type: String, maxlength: 300 },
    notes: { type: String, maxlength: 5000 },
    organizationId: { type: String },
    lostReason: { type: String, maxlength: 300 },
  },
  { timestamps: true, collection: 'crm_leads' }
);

export const LeadModel = mongoose.model<ILeadDocument>('Lead', LeadSchema);
