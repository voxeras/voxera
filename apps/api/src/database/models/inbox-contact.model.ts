import mongoose, { Schema, Document } from 'mongoose';

export type InboxContactStage = 'open' | 'pending' | 'waiting' | 'resolved';

export interface IInboxContactDocument extends Document {
  organizationId: string;
  workspaceId: string;
  customerId: string;
  name: string;
  handle: string;
  email: string | null;
  company: string | null;
  stage: InboxContactStage;
  tags: string[];
  notes: string[];
  lastConversationId: string | null;
  lastMessageAt: Date | null;
  deletedAt: Date | null;
}

const InboxContactSchema = new Schema<IInboxContactDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    customerId: { type: String, required: true },
    name: { type: String, required: true },
    handle: { type: String, required: true },
    email: { type: String, default: null },
    company: { type: String, default: null },
    stage: { type: String, enum: ['open', 'pending', 'waiting', 'resolved'], default: 'open' },
    tags: { type: [String], default: [] },
    notes: { type: [String], default: [] },
    lastConversationId: { type: String, default: null },
    lastMessageAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'inbox_contacts' }
);

InboxContactSchema.index({ organizationId: 1, workspaceId: 1, customerId: 1 }, { unique: true });

export const InboxContactModel = mongoose.model<IInboxContactDocument>('inbox_contact', InboxContactSchema);
