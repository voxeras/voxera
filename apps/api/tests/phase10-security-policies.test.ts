import { isIpInCidr } from '../src/modules/security-policies/ip-filter.middleware';
import { securityPolicyService } from '../src/modules/security-policies/security-policy.service';
import { OrganizationSecurityPolicyModel } from '../src/database/models/organization-security-policy.model';
import { SessionModel } from '../src/database/models/session.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';

jest.mock('../src/database/models/organization-security-policy.model', () => {
  let policy: any = null;
  return {
    OrganizationSecurityPolicyModel: {
      findOne: jest.fn().mockImplementation(() => Promise.resolve(policy)),
      findOneAndUpdate: jest.fn().mockImplementation((q: any, u: any) => {
        policy = { organizationId: q.organizationId, ...u.$set };
        return Promise.resolve(policy);
      }),
      create: jest.fn().mockImplementation((p: any) => {
        policy = { ...p };
        return Promise.resolve(policy);
      }),
    },
  };
});

jest.mock('../src/database/models/data-residency-policy.model', () => ({
  DataResidencyPolicyModel: {
    findOne: jest.fn().mockResolvedValue({
      organizationId: 'org-sec-1',
      primaryRegion: 'us-east',
      allowedRegions: ['us-east', 'us-west'],
      failoverRegions: ['us-west'],
      dataResidencyMode: 'global',
    }),
    findOneAndUpdate: jest.fn().mockResolvedValue({
      organizationId: 'org-sec-1',
      primaryRegion: 'eu-west',
      allowedRegions: ['eu-west'],
      failoverRegions: ['us-east'],
      dataResidencyMode: 'restricted',
    }),
  },
}));

jest.mock('../src/database/models/session.model', () => ({
  SessionModel: {
    updateMany: jest.fn().mockResolvedValue({ modifiedCount: 3 }),
  },
}));

jest.mock('../src/database/models/organization-membership.model', () => ({
  OrganizationMembershipModel: {
    find: jest.fn().mockResolvedValue([{ userId: 'u1' }, { userId: 'u2' }]),
  },
}));

jest.mock('../src/database/models/audit-log.model', () => ({
  AuditLogModel: {
    create: jest.fn().mockResolvedValue({ _id: 'audit-sec-1' }),
  },
}));

describe('Phase 10: Enterprise Security Policies & IP Filtering', () => {
  it('should evaluate CIDR subnets correctly for IPv4 and single host IPs', () => {
    // /24 subnet match
    expect(isIpInCidr('192.168.1.50', '192.168.1.0/24')).toBe(true);
    expect(isIpInCidr('192.168.2.1', '192.168.1.0/24')).toBe(false);

    // /16 subnet match
    expect(isIpInCidr('10.50.100.2', '10.50.0.0/16')).toBe(true);
    expect(isIpInCidr('10.51.1.1', '10.50.0.0/16')).toBe(false);

    // /32 exact match
    expect(isIpInCidr('203.0.113.5', '203.0.113.5')).toBe(true);
    expect(isIpInCidr('203.0.113.6', '203.0.113.5')).toBe(false);
  });

  it('should update organization security policy and invalidate active sessions', async () => {
    const updated = await securityPolicyService.updatePolicy('org-sec-1', {
      ipAllowlist: ['192.168.1.0/24'],
      sessionMaxAgeHours: 24,
      requireMfa: true,
    });

    expect(updated.sessionMaxAgeHours).toBe(24);
    expect(updated.requireMfa).toBe(true);
    expect(SessionModel.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ userId: { $in: ['u1', 'u2'] } }),
      expect.objectContaining({ $set: { isActive: false } })
    );
  });
});
