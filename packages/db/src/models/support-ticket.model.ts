import mongoose, { Schema, Document, Types } from 'mongoose';

export const TICKET_STATUSES = ['open', 'pending', 'resolved'] as const;
export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export interface ITicketEntry {
  at: Date;
  staffEmail?: string;
  kind: 'comment' | 'status' | 'assign';
  body: string;
}

/** A support case tracked in the ops CRM. */
export interface ISupportTicketDocument extends Document {
  number: number;
  subject: string;
  description?: string;
  organizationId?: string;
  contactEmail?: string;
  status: TicketStatus;
  priority: TicketPriority;
  assigneeStaffId?: Types.ObjectId;
  assigneeEmail?: string;
  entries: ITicketEntry[];
  resolvedAt?: Date;
  createdByEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

const SupportTicketSchema = new Schema<ISupportTicketDocument>(
  {
    number: { type: Number, required: true, unique: true },
    subject: { type: String, required: true, maxlength: 200, trim: true },
    description: { type: String, maxlength: 10000 },
    organizationId: { type: String, index: true },
    contactEmail: { type: String, lowercase: true, trim: true },
    status: { type: String, enum: TICKET_STATUSES as unknown as string[], default: 'open', index: true },
    priority: { type: String, enum: TICKET_PRIORITIES as unknown as string[], default: 'normal' },
    assigneeStaffId: { type: Schema.Types.ObjectId, ref: 'StaffUser', index: true },
    assigneeEmail: { type: String },
    entries: [
      {
        _id: false,
        at: { type: Date, default: Date.now },
        staffEmail: String,
        kind: { type: String, enum: ['comment', 'status', 'assign'], default: 'comment' },
        body: { type: String, maxlength: 5000 },
      },
    ],
    resolvedAt: { type: Date },
    createdByEmail: { type: String, required: true },
  },
  { timestamps: true, collection: 'crm_support_tickets' }
);

SupportTicketSchema.index({ status: 1, updatedAt: -1 });

export const SupportTicketModel = mongoose.model<ISupportTicketDocument>('SupportTicket', SupportTicketSchema);
