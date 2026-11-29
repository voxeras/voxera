import mongoose, { Schema, Document } from 'mongoose';

/** A vendor's bill, entered by finance (or pulled from the vendor), checked against metered usage. */
export interface IVendorInvoiceDocument extends Document {
  vendorId: string;
  number: string;
  periodStart: Date;
  periodEnd: Date;
  amount: number;
  currency: string;
  /** Amount in USD for totals; finance enters the rate for non-USD bills. */
  amountUsd: number;
  dueDate: Date;
  status: 'pending' | 'paid' | 'disputed';
  paidAt: Date | null;
  paidByEmail: string | null;
  /** Link to the PDF in the vendor portal or shared drive. */
  documentUrl: string;
  notes: string;
  createdByEmail: string;
  createdAt: Date;
  updatedAt: Date;
}

const VendorInvoiceSchema = new Schema<IVendorInvoiceDocument>(
  {
    vendorId: { type: String, required: true, index: true },
    number: { type: String, required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'USD' },
    amountUsd: { type: Number, required: true, min: 0 },
    dueDate: { type: Date, required: true },
    status: { type: String, enum: ['pending', 'paid', 'disputed'], default: 'pending' },
    paidAt: { type: Date, default: null },
    paidByEmail: { type: String, default: null },
    documentUrl: { type: String, default: '' },
    notes: { type: String, default: '' },
    createdByEmail: { type: String, required: true },
  },
  { timestamps: true, collection: 'vendor_invoices' }
);

VendorInvoiceSchema.index({ vendorId: 1, number: 1 }, { unique: true });
VendorInvoiceSchema.index({ status: 1, dueDate: 1 });

export const VendorInvoiceModel = mongoose.model<IVendorInvoiceDocument>('VendorInvoice', VendorInvoiceSchema);
