import { Schema, model, type Document } from 'mongoose';
import type { SubscriptionDocument } from '@voxera/types';

export interface SubscriptionModelDocument
  extends Omit<SubscriptionDocument, '_id'>,
    Document {
  subscriptionId?: string;
}

const subscriptionSchema = new Schema<SubscriptionModelDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    planId: { type: String, required: true },
    planName: { type: String, required: true },
    subscriptionId: { type: String },
    provider: {
      type: String,
      enum: ['stripe', 'razorpay', 'paypal'],
      default: 'stripe',
    },
    currency: { type: String, default: 'USD' },
    countryCode: { type: String, default: 'US' },
    gatewaySubscriptionId: { type: String },
    gatewayCustomerId: { type: String },
    status: {
      type: String,
      enum: ['active', 'trialing', 'past_due', 'canceled'],
      default: 'active',
      index: true,
    },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, required: true },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    priceMonthly: { type: Number, default: 0 },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
    collection: 'subscriptions',
  }
);

subscriptionSchema.index({ organizationId: 1 }, { unique: true });

export const SubscriptionModel = model<SubscriptionModelDocument>(
  'Subscription',
  subscriptionSchema
);
