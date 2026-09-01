import mongoose, { Schema, Document } from 'mongoose';
import type { OrganizationMembership, OrgRole, MembershipStatus } from '@voxera/types';

export interface IOrganizationMembershipDocument
  extends Document,
    Omit<OrganizationMembership, '_id'> {}

const OrganizationMembershipSchema = new Schema<IOrganizationMembershipDocument>(
  {
    userId: { type: String, required: true, ref: 'user' },
    organizationId: { type: String, required: true, ref: 'organization' },
    orgRole: {
      type: String,
      enum: ['owner', 'admin', 'member'] as OrgRole[],
      default: 'member',
    },
    status: {
      type: String,
      enum: ['active', 'invited', 'suspended'] as MembershipStatus[],
      default: 'active',
    },
    invitedBy: { type: String, default: null, ref: 'user' },
    invitedAt: { type: Date, default: null },
    joinedAt: { type: Date, default: Date.now },
  },
  {
    timestamps: true,
  }
);

OrganizationMembershipSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
OrganizationMembershipSchema.index({ userId: 1, status: 1 });
OrganizationMembershipSchema.index({ organizationId: 1, orgRole: 1 });

export const OrganizationMembershipModel = mongoose.model<IOrganizationMembershipDocument>(
  'organization_membership',
  OrganizationMembershipSchema
);
