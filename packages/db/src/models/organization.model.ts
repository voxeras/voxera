import mongoose, { Schema, Document } from 'mongoose';
import type { Organization, SubscriptionStatus } from '@voxera/types';

export interface IOrganizationDocument extends Document, Omit<Organization, '_id'> {}

const OrganizationSchema = new Schema<IOrganizationDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    logo: { type: String, default: null },
    industry: { type: String, default: null },
    website: { type: String, default: null },
    billingEmail: { type: String, default: '', lowercase: true, trim: true },
    planId: { type: String, default: 'free' },
    subscriptionStatus: {
      type: String,
      enum: ['trialing', 'active', 'past_due', 'canceled'] as SubscriptionStatus[],
      default: 'active',
    },
    subscriptionId: { type: String, default: null },
    trialEndsAt: { type: Date, default: null },
    usageCounters: {
      workspaces: { type: Number, default: 0 },
      members: { type: Number, default: 1 },
      socialAccounts: { type: Number, default: 0 },
      aiCreditsUsed: { type: Number, default: 0 },
      storageUsedBytes: { type: Number, default: 0 },
      lastReconciledAt: { type: Date, default: null },
    },
    settings: {
      defaultTimezone: { type: String, default: 'UTC' },
      defaultLocale: { type: String, default: 'en' },
      features: { type: Schema.Types.Mixed, default: {} },
    },
    limitOverrides: { type: Schema.Types.Mixed, default: null },
    // White-label: what clients see on approval links, the client portal, bio pages and reports.
    // Image editor brand kit: available on every plan.
    brandKit: {
      colors: { type: [String], default: [] },
      logoDataUrl: { type: String, default: null },
      headingFont: { type: String, default: 'Poppins' },
      bodyFont: { type: String, default: 'Inter' },
    },
    branding: {
      displayName: { type: String, default: null, trim: true },
      primaryColor: { type: String, default: null },
      hidePoweredBy: { type: Boolean, default: false },
    },
    // Denormalized convenience field. Authoritative ownership is verified via organization_memberships (orgRole === 'owner')
    ownerId: { type: String, required: true, ref: 'user' },
    deletedAt: { type: Date, default: null },
  },
  {
    timestamps: true,
  }
);

OrganizationSchema.index({ ownerId: 1, deletedAt: 1 });
OrganizationSchema.index({ deletedAt: 1, createdAt: -1 });

export const OrganizationModel = mongoose.model<IOrganizationDocument>(
  'organization',
  OrganizationSchema
);
