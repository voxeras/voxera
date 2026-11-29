import { Schema, model, type Document } from 'mongoose';
import type { SubscriptionDocument } from '@voxera/types';

export interface SubscriptionModelDocument
  extends Omit<SubscriptionDocument, '_id'>,
    Document {
  subscriptionId?: string;
  addons: SubscriptionAddon[];
}

/** A paid add-on on top of the plan (see ADDON_CATALOG). */
export interface SubscriptionAddon {
  slug: string;
  status: 'active' | 'canceled';
  provider: 'stripe' | 'razorpay' | 'paypal';
  /** Stripe subscription item that bills it. */
  stripeItemId?: string | null;
  /** Razorpay order that paid for the current period. */
  razorpayOrderId?: string | null;
  priceMonthly: number;
  currency: string;
  startedAt: Date;
  /** Paid until (Razorpay periods; Stripe renews with the plan). */
  paidThrough?: Date | null;
  cancelAtPeriodEnd: boolean;
  canceledAt?: Date | null;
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
    addons: {
      type: [
        new Schema<SubscriptionAddon>(
          {
            slug: { type: String, required: true },
            status: { type: String, enum: ['active', 'canceled'], default: 'active' },
            provider: { type: String, enum: ['stripe', 'razorpay', 'paypal'], required: true },
            stripeItemId: { type: String, default: null },
            razorpayOrderId: { type: String, default: null },
            priceMonthly: { type: Number, default: 0 },
            currency: { type: String, default: 'USD' },
            startedAt: { type: Date, default: Date.now },
            paidThrough: { type: Date, default: null },
            cancelAtPeriodEnd: { type: Boolean, default: false },
            canceledAt: { type: Date, default: null },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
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
