import mongoose, { Schema, Document } from 'mongoose';
import { OrganizationSecurityPolicy } from '@voxera/types';

export interface OrganizationSecurityPolicyDocument
  extends Omit<OrganizationSecurityPolicy, '_id' | 'createdAt' | 'updatedAt'>,
    Document {}

const OrganizationSecurityPolicySchema = new Schema<OrganizationSecurityPolicyDocument>(
  {
    organizationId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    enforceSso: {
      type: Boolean,
      default: false,
    },
    allowedEmailDomains: [{ type: String }],
    ipAllowlist: [{ type: String }],
    sessionMaxAgeHours: {
      type: Number,
      default: 168, // 7 days
    },
    idleSessionTimeoutMinutes: {
      type: Number,
      default: 120, // 2 hours
    },
    requireMfa: {
      type: Boolean,
      default: false,
    },
    allowedAuthMethods: [{ type: String }],
    restrictApiKeyCreation: {
      type: Boolean,
      default: false,
    },
    restrictExternalIntegrations: {
      type: Boolean,
      default: false,
    },
    allowedRegions: [{ type: String }],
  },
  {
    timestamps: true,
    collection: 'organization_security_policies',
  }
);

export const OrganizationSecurityPolicyModel =
  mongoose.models.OrganizationSecurityPolicy ||
  mongoose.model<OrganizationSecurityPolicyDocument>(
    'OrganizationSecurityPolicy',
    OrganizationSecurityPolicySchema
  );
