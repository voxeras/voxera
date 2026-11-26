import { Schema, model, Document } from 'mongoose';

export interface IBillingCustomer extends Document {
  organizationId: string;
  provider: 'stripe' | 'razorpay' | 'paypal';
  providerCustomerId: string;
  email?: string;
  name?: string;
  currency?: string;
  countryCode?: string;
  createdAt: Date;
  updatedAt: Date;
}

const BillingCustomerSchema = new Schema<IBillingCustomer>(
  {
    organizationId: { type: String, required: true },
    provider: {
      type: String,
      enum: ['stripe', 'razorpay', 'paypal'],
      required: true,
      default: 'stripe',
    },
    providerCustomerId: { type: String, required: true },
    email: { type: String },
    name: { type: String },
    currency: { type: String, default: 'USD' },
    countryCode: { type: String, default: 'US' },
  },
  { timestamps: true, collection: 'billing_customers' }
);

BillingCustomerSchema.index({ organizationId: 1, provider: 1 }, { unique: true });
BillingCustomerSchema.index({ providerCustomerId: 1 });

export const BillingCustomerModel = model<IBillingCustomer>(
  'BillingCustomer',
  BillingCustomerSchema
);
