import mongoose, { Schema, Document, Types } from 'mongoose';

export const TICKET_STATUSES = ['open', 'pending', 'resolved'] as const;
export const TICKET_PRIORITIES = ['low', 'normal', 'high', 'urgent'] as const;
export type TicketStatus = (typeof TICKET_STATUSES)[number];
export type TicketPriority = (typeof TICKET_PRIORITIES)[number];

export interface ITicketEntry {
  at: Date;
  staffEmail?: string;
  /** comment = internal note; reply = answered the customer (counts as the first response). */
  kind: 'comment' | 'reply' | 'status' | 'assign' | 'sla';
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
  /** Support SLA, fixed when the ticket opens from the customer's plan (see SUPPORT_TIERS). */
  planSlug?: string;
  supportTier?: string;
  tierRank?: number;
  firstResponseDueAt?: Date;
  resolutionDueAt?: Date;
  firstRespondedAt?: Date;
  /** Next deadline that matters (first reply until sent, then resolution); sorts the queue. */
  nextDueAt?: Date;
  /** When each target was missed (set by the breach check), and when staff were alerted. */
  firstResponseBreachedAt?: Date;
  resolutionBreachedAt?: Date;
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
        kind: { type: String, enum: ['comment', 'reply', 'status', 'assign', 'sla'], default: 'comment' },
        body: { type: String, maxlength: 5000 },
      },
    ],
    resolvedAt: { type: Date },
    planSlug: { type: String },
    supportTier: { type: String, index: true },
    tierRank: { type: Number, default: 3 },
    firstResponseDueAt: { type: Date },
    resolutionDueAt: { type: Date },
    firstRespondedAt: { type: Date },
    nextDueAt: { type: Date },
    firstResponseBreachedAt: { type: Date },
    resolutionBreachedAt: { type: Date },
    createdByEmail: { type: String, required: true },
  },
  { timestamps: true, collection: 'crm_support_tickets' }
);

SupportTicketSchema.index({ status: 1, updatedAt: -1 });
// The queue (most urgent first) and the breach check.
SupportTicketSchema.index({ status: 1, nextDueAt: 1, tierRank: 1 });
SupportTicketSchema.index({ organizationId: 1, createdAt: -1 });

export const SupportTicketModel = mongoose.model<ISupportTicketDocument>('SupportTicket', SupportTicketSchema);
