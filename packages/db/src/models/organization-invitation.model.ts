import mongoose, { Schema, Document } from 'mongoose';
import type { OrganizationInvitation, OrgRole, InvitationStatus, WorkspaceRole } from '@voxera/types';

export interface IOrganizationInvitationDocument
  extends Document,
    Omit<OrganizationInvitation, '_id'> {}

const WorkspaceAssignmentSchema = new Schema(
  {
    workspaceId: { type: String, required: true, ref: 'workspace' },
    workspaceRole: {
      type: String,
      required: true,
      enum: ['manager', 'editor', 'contributor', 'analyst', 'viewer'] as WorkspaceRole[],
    },
  },
  { _id: false }
);

const OrganizationInvitationSchema = new Schema<IOrganizationInvitationDocument>(
  {
    organizationId: { type: String, required: true, ref: 'organization' },
    email: { type: String, required: true, lowercase: true, trim: true },
    orgRole: {
      type: String,
      enum: ['owner', 'admin', 'member'] as OrgRole[],
      default: 'member',
    },
    workspaceAssignments: { type: [WorkspaceAssignmentSchema], default: [] },
    tokenHash: { type: String, required: true },
    invitedBy: { type: String, required: true, ref: 'user' },
    expiresAt: { type: Date, required: true },
    status: {
      type: String,
      enum: ['pending', 'accepted', 'revoked', 'expired'] as InvitationStatus[],
      default: 'pending',
    },
    acceptedAt: { type: Date, default: null },
    acceptedByUserId: { type: String, default: null, ref: 'user' },
  },
  {
    timestamps: true,
  }
);

OrganizationInvitationSchema.index({ tokenHash: 1 });
OrganizationInvitationSchema.index({ organizationId: 1, email: 1, status: 1 });
OrganizationInvitationSchema.index({ organizationId: 1, status: 1 });
OrganizationInvitationSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 30 * 86400 }); // Retain 30 days for audit

export const OrganizationInvitationModel = mongoose.model<IOrganizationInvitationDocument>(
  'organization_invitation',
  OrganizationInvitationSchema
);
