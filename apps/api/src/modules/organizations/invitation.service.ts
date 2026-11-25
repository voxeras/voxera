import { OrganizationInvitationModel } from '../../database/models/organization-invitation.model';
import { OrganizationMembershipModel } from '../../database/models/organization-membership.model';
import { WorkspaceMembershipModel } from '../../database/models/workspace-membership.model';
import { OrganizationModel } from '../../database/models/organization.model';
import { UserModel } from '../../database/models/user.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { tokenService, ITokenService } from '../auth/token.service';
import { emailService, IEmailService } from '../auth/email/email.service';
import { ConflictError } from '../../common/errors/conflict-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { EVENT_TYPES } from '@voxera/constants';
import { randomUUID } from 'crypto';
import type { CreateInvitationInput } from '@voxera/validation';
import { entitlementService } from '../billing/entitlement.service';
import type { AuthenticatedUser } from '@voxera/types';

export class InvitationService {
  private readonly INVITATION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

  constructor(
    private readonly tokens: ITokenService = tokenService,
    private readonly emails: IEmailService = emailService
  ) {}

  /**
   * Creates and dispatches a secure organization invitation.
   */
  async createInvitation(
    organizationId: string,
    invitedByUserId: string,
    input: CreateInvitationInput
  ) {
    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization not found');

    const email = input.email.toLowerCase();

    // Check if target is already an active member
    const existingUser = await UserModel.findOne({ email });
    if (existingUser) {
      const existingMembership = await OrganizationMembershipModel.findOne({
        organizationId,
        userId: existingUser._id.toString(),
        status: 'active',
      });
      if (existingMembership) {
        throw new ConflictError('This user is already an active member of the organization');
      }
    }

    // Invalidate any older pending invitations for this email in this org
    await OrganizationInvitationModel.updateMany(
      { organizationId, email, status: 'pending' },
      { status: 'revoked' }
    );

    await entitlementService.assertRoom(organizationId, 'members');

    // Generate secure token
    const rawToken = this.tokens.generateSecureToken(32);
    const tokenHash = this.tokens.hashToken(rawToken);
    const expiresAt = new Date(Date.now() + this.INVITATION_TTL_MS);

    const invitation = await OrganizationInvitationModel.create({
      organizationId,
      email,
      orgRole: input.orgRole || 'member',
      workspaceAssignments: input.workspaceAssignments || [],
      tokenHash,
      invitedBy: invitedByUserId,
      expiresAt,
      status: 'pending',
    });

    const inviter = await UserModel.findById(invitedByUserId);
    const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : 'A team member';

    // Dispatch email
    const invitee = await UserModel.findOne({ email: email.toLowerCase(), deletedAt: null });
    this.emails
      .sendInvitationEmail(email, org.name, input.orgRole || 'member', rawToken, inviterName, invitee?.locale || 'en')
      .catch(() => {});

    // Emit outbox event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.ORGANIZATION.MEMBER_INVITED,
      payload: {
        organizationId,
        invitationId: invitation._id.toString(),
        email,
        orgRole: input.orgRole,
        invitedBy: invitedByUserId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'invitation-service',
        organizationId,
        userId: invitedByUserId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return {
      invitation,
      rawToken, // Returned for testing or immediate distribution
    };
  }

  /**
   * Retrieves invitation metadata for acceptance preview.
   */
  async getInvitationByToken(rawToken: string) {
    const tokenHash = this.tokens.hashToken(rawToken);
    const invitation = await OrganizationInvitationModel.findOne({
      tokenHash,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });

    if (!invitation) {
      throw new NotFoundError('Invitation is invalid, revoked, or has expired');
    }

    const org = await OrganizationModel.findById(invitation.organizationId);
    const inviter = await UserModel.findById(invitation.invitedBy);

    return {
      invitationId: invitation._id.toString(),
      organizationId: invitation.organizationId,
      organizationName: org?.name || 'Unknown Organization',
      email: invitation.email,
      orgRole: invitation.orgRole,
      workspaceCount: invitation.workspaceAssignments?.length || 0,
      invitedBy: inviter ? `${inviter.firstName} ${inviter.lastName}` : 'Team Admin',
      expiresAt: invitation.expiresAt,
    };
  }

  /**
   * Accepts an invitation atomically.
   */
  async acceptInvitation(rawToken: string, user: AuthenticatedUser) {
    const tokenHash = this.tokens.hashToken(rawToken);
    const invitation = await OrganizationInvitationModel.findOne({
      tokenHash,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });

    if (!invitation) {
      throw new NotFoundError('Invitation is invalid, revoked, or has expired');
    }

    // Email matching verification
    if (invitation.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenError(
        `This invitation was sent to ${invitation.email}. You are signed in as ${user.email}.`
      );
    }

    // Email verification policy check
    if (!user.emailVerified) {
      throw new ForbiddenError('Your email address must be verified before accepting invitations');
    }

    const orgId = invitation.organizationId;

    // Check if membership already exists
    let membership = await OrganizationMembershipModel.findOne({
      organizationId: orgId,
      userId: user.id,
    });

    if (membership) {
      membership.status = 'active';
      membership.orgRole = invitation.orgRole;
      await membership.save();
    } else {
      membership = await OrganizationMembershipModel.create({
        organizationId: orgId,
        userId: user.id,
        orgRole: invitation.orgRole,
        status: 'active',
        invitedBy: invitation.invitedBy,
        invitedAt: (invitation as any).createdAt,
        joinedAt: new Date(),
      });

      // Increment member counter
      await OrganizationModel.updateOne(
        { _id: orgId },
        { $inc: { 'usageCounters.members': 1 } }
      );
    }

    // Assign to requested workspaces
    if (invitation.workspaceAssignments && invitation.workspaceAssignments.length > 0) {
      for (const assignment of invitation.workspaceAssignments) {
        await WorkspaceMembershipModel.findOneAndUpdate(
          {
            organizationId: orgId,
            workspaceId: assignment.workspaceId,
            userId: user.id,
          },
          {
            organizationId: orgId,
            workspaceId: assignment.workspaceId,
            userId: user.id,
            workspaceRole: assignment.workspaceRole,
          },
          { upsert: true, new: true }
        );
      }
    }

    // Mark invitation as accepted
    invitation.status = 'accepted';
    invitation.acceptedAt = new Date();
    invitation.acceptedByUserId = user.id;
    await invitation.save();

    // Emit event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.ORGANIZATION.MEMBER_JOINED,
      payload: {
        organizationId: orgId,
        userId: user.id,
        orgRole: invitation.orgRole,
        invitationId: invitation._id.toString(),
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'invitation-service',
        organizationId: orgId,
        userId: user.id,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return {
      organizationId: orgId,
      membership,
      message: 'Successfully joined organization',
    };
  }

  /**
   * Resends an existing invitation with a fresh token.
   */
  async resendInvitation(organizationId: string, invitationId: string, operatorUserId: string) {
    const invitation = await OrganizationInvitationModel.findOne({
      _id: invitationId,
      organizationId,
    });

    if (!invitation) throw new NotFoundError('Invitation not found');

    const rawToken = this.tokens.generateSecureToken(32);
    invitation.tokenHash = this.tokens.hashToken(rawToken);
    invitation.expiresAt = new Date(Date.now() + this.INVITATION_TTL_MS);
    invitation.status = 'pending';
    invitation.invitedBy = operatorUserId;
    await invitation.save();

    const org = await OrganizationModel.findById(organizationId);
    const inviter = await UserModel.findById(operatorUserId);
    const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : 'A team member';

    const invitee = await UserModel.findOne({ email: invitation.email.toLowerCase(), deletedAt: null });
    this.emails
      .sendInvitationEmail(
        invitation.email,
        org?.name || 'an organization',
        invitation.orgRole,
        rawToken,
        inviterName,
        invitee?.locale || 'en'
      )
      .catch(() => {});

    return { invitation, rawToken };
  }

  /**
   * Revokes a pending invitation.
   */
  async revokeInvitation(organizationId: string, invitationId: string) {
    const invitation = await OrganizationInvitationModel.findOne({
      _id: invitationId,
      organizationId,
    });

    if (!invitation) throw new NotFoundError('Invitation not found');

    invitation.status = 'revoked';
    await invitation.save();

    return { message: 'Invitation revoked successfully' };
  }

  /**
   * Lists all organization invitations (pending, accepted, expired, revoked).
   */
  async listInvitations(organizationId: string) {
    const invitations = await OrganizationInvitationModel.find({
      organizationId,
    }).sort({ createdAt: -1 });

    return invitations;
  }
}

export const invitationService = new InvitationService();
