import { OrganizationSecurityPolicyModel } from '../../database/models/organization-security-policy.model';
import { DataResidencyPolicyModel } from '../../database/models/data-residency-policy.model';
import { SessionModel } from '../../database/models/session.model';
import { OrganizationMembershipModel } from '../../database/models/organization-membership.model';
import { AuditLogModel } from '../../database/models/audit-log.model';
import { RegionResolver } from '@voxera/platform';

export class SecurityPolicyService {
  /**
   * Retrieves security policy for an organization.
   */
  public async getPolicy(organizationId: string) {
    let policy = await OrganizationSecurityPolicyModel.findOne({ organizationId });
    if (!policy) {
      policy = await OrganizationSecurityPolicyModel.create({
        organizationId,
        enforceSso: false,
        allowedEmailDomains: [],
        ipAllowlist: [],
        sessionMaxAgeHours: 168,
        idleSessionTimeoutMinutes: 120,
        requireMfa: false,
        allowedAuthMethods: ['password', 'google', 'sso'],
        restrictApiKeyCreation: false,
        restrictExternalIntegrations: false,
        allowedRegions: ['us-east', 'us-west', 'eu-west', 'ap-south'],
      });
    }
    return policy;
  }

  /**
   * Updates organization security policy and revokes active sessions if required.
   */
  public async updatePolicy(organizationId: string, updateData: any) {
    const policy = await OrganizationSecurityPolicyModel.findOneAndUpdate(
      { organizationId },
      { $set: updateData },
      { new: true, upsert: true }
    );

    // If session constraints tightened or IP allowlist enabled, invalidate non-compliant sessions
    if (updateData.ipAllowlist || updateData.sessionMaxAgeHours || updateData.enforceSso) {
      const memberships = await OrganizationMembershipModel.find({ organizationId });
      const userIds = memberships.map((m) => m.userId);

      // Invalidate active sessions
      await SessionModel.updateMany(
        { userId: { $in: userIds }, isActive: true },
        { $set: { isActive: false } }
      );
    }

    await AuditLogModel.create({
      organizationId,
      action: 'security.policy.updated',
      resourceType: 'security_policy',
      resourceId: organizationId,
      details: updateData,
    });

    return policy;
  }

  /**
   * Retrieves data residency policy.
   */
  public async getDataResidency(organizationId: string) {
    let policy = await DataResidencyPolicyModel.findOne({ organizationId });
    if (!policy) {
      policy = await DataResidencyPolicyModel.create({
        organizationId,
        primaryRegion: 'us-east',
        allowedRegions: ['us-east', 'us-west', 'eu-west', 'ap-south'],
        failoverRegions: ['us-west'],
        dataResidencyMode: 'global',
      });
    }
    return policy;
  }

  /**
   * Updates data residency policy.
   */
  public async updateDataResidency(organizationId: string, data: any) {
    const policy = await DataResidencyPolicyModel.findOneAndUpdate(
      { organizationId },
      { $set: data },
      { new: true, upsert: true }
    );

    RegionResolver.setTenantPolicy({
      organizationId,
      primaryRegion: policy.primaryRegion as any,
      allowedRegions: policy.allowedRegions as any[],
      failoverRegions: policy.failoverRegions as any[],
      dataResidencyMode: policy.dataResidencyMode as any,
    });

    await AuditLogModel.create({
      organizationId,
      action: 'data.residency.updated',
      resourceType: 'data_residency_policy',
      resourceId: organizationId,
      details: data,
    });

    return policy;
  }
}

export const securityPolicyService = new SecurityPolicyService();
