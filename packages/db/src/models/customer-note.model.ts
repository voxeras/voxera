import mongoose, { Schema, Document, Types } from 'mongoose';

/** An internal note about a customer organization, written by staff in the ops console. Never shown to customers. */
export interface ICustomerNoteDocument extends Document {
  organizationId: string;
  body: string;
  pinned: boolean;
  authorStaffId: Types.ObjectId;
  authorEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerNoteSchema = new Schema<ICustomerNoteDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    body: { type: String, required: true, maxlength: 5000 },
    pinned: { type: Boolean, default: false },
    authorStaffId: { type: Schema.Types.ObjectId, ref: 'StaffUser', required: true },
    authorEmail: { type: String, required: true },
  },
  { timestamps: true, collection: 'crm_customer_notes' }
);

export const CustomerNoteModel = mongoose.model<ICustomerNoteDocument>('CustomerNote', CustomerNoteSchema);
