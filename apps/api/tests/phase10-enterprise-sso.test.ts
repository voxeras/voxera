import { enterpriseSsoService } from '../src/modules/enterprise-identity/enterprise-sso.service';
import { enterpriseDomainService } from '../src/modules/enterprise-identity/enterprise-domain.service';
import { EnterpriseSsoConfigurationModel } from '../src/database/models/enterprise-sso-configuration.model';
import { EnterpriseDomainModel } from '../src/database/models/enterprise-domain.model';
import { OrganizationModel } from '../src/database/models/organization.model';
import { UserModel } from '../src/database/models/user.model';
import { OrganizationMembershipModel } from '../src/database/models/organization-membership.model';
import { SessionModel } from '../src/database/models/session.model';
import { AuditLogModel } from '../src/database/models/audit-log.model';
import { SAML } from '@node-saml/node-saml';

jest.mock('../src/database/models/enterprise-sso-configuration.model', () => {
  let store: any = null;
  return {
    EnterpriseSsoConfigurationModel: {
      findOne: jest.fn().mockImplementation(() => Promise.resolve(store)),
      find: jest.fn().mockImplementation(() => Promise.resolve(store ? [store] : [])),
      findOneAndUpdate: jest.fn().mockImplementation((query: any, update: any) => {
        store = { _id: 'sso-1', organizationId: query.organizationId, ...update.$set };
        return Promise.resolve(store);
      }),
    },
  };
});

jest.mock('../src/database/models/enterprise-domain.model', () => {
  const domains = new Map<string, any>();
  return {
    EnterpriseDomainModel: {
      find: jest.fn().mockImplementation((q: any) =>
        Promise.resolve(Array.from(domains.values()).filter((d) => d.organizationId === q.organizationId))
      ),
      findOne: jest.fn().mockImplementation((q: any) => {
        if (q.domain) {
          for (const d of domains.values()) {
            if (d.domain === q.domain) return Promise.resolve(d);
          }
        }
        if (q._id) return Promise.resolve(domains.get(q._id) || null);
        return Promise.resolve(null);
      }),
      create: jest.fn().mockImplementation((d: any) => {
        const id = `dom-${Date.now()}`;
        const item = { _id: id, ...d, save: jest.fn().mockResolvedValue(true) };
        domains.set(id, item);
        return Promise.resolve(item);
      }),
      exists: jest.fn().mockImplementation((q: any) => {
        for (const d of domains.values()) {
          if (d.organizationId === q.organizationId && d.domain === q.domain && (!q.status || d.status === q.status)) {
            return Promise.resolve({ _id: d._id });
          }
        }
        return Promise.resolve(null);
      }),
      findOneAndDelete: jest.fn().mockImplementation((q: any) => {
        const item = domains.get(q._id);
        if (item && item.organizationId === q.organizationId) {
          domains.delete(q._id);
          return Promise.resolve(item);
        }
        return Promise.resolve(null);
      }),
    },
  };
});

jest.mock('../src/database/models/organization.model', () => ({
  OrganizationModel: {
    findById: jest.fn().mockResolvedValue({ _id: 'org-ent-1', slug: 'acme-corp' }),
    findOne: jest.fn().mockResolvedValue({ _id: 'org-ent-1', slug: 'acme-corp' }),
  },
}));

jest.mock('../src/database/models/user.model', () => {
  const users = new Map<string, any>();
  return {
    UserModel: {
      findOne: jest.fn().mockImplementation((q: any) => {
        if (q.email) return Promise.resolve(users.get(q.email) || null);
        return Promise.resolve(null);
      }),
      create: jest.fn().mockImplementation((u: any) => {
        const id = `usr-${Date.now()}`;
        const item = { _id: id, ...u };
        users.set(u.email, item);
        return Promise.resolve(item);
      }),
    },
  };
});

jest.mock('../src/database/models/organization-membership.model', () => ({
  OrganizationMembershipModel: {
    findOne: jest.fn().mockResolvedValue(null),
    create: jest.fn().mockResolvedValue({ _id: 'mem-1', orgRole: 'member', status: 'active' }),
  },
}));

jest.mock('../src/database/models/session.model', () => ({
  SessionModel: {
    create: jest.fn().mockImplementation((s: any) => {
      const id = `sess-${Date.now()}`;
      return Promise.resolve({
        _id: id,
        ...s,
        save: jest.fn().mockResolvedValue(true),
      });
    }),
  },
}));

jest.mock('../src/database/models/audit-log.model', () => ({
  AuditLogModel: {
    create: jest.fn().mockResolvedValue({ _id: 'audit-1' }),
  },
}));

describe('Phase 10: Enterprise SSO & Domain Verification', () => {
  const orgId = 'org-ent-1';

  it('should encrypt SAML certificate and OIDC secrets when saving SSO configuration', async () => {
    const res = await enterpriseSsoService.configureSso(orgId, {
      providerType: 'saml',
      saml: {
        entityId: 'https://idp.okta.com/exk123',
        ssoUrl: 'https://idp.okta.com/sso',
        certificate: 'MIIDpDCCAoygAwIBAgIGAYzMockCertificatePEM',
        audience: 'https://api.voxera.io/saml/metadata',
      },
      enforceSso: true,
    });

    expect(res).toBeDefined();
    expect(res.providerType).toBe('saml');
    expect(res.saml?.certificateEncrypted).toBeDefined();
    expect(res.saml?.certificateEncrypted.ciphertext).toBeDefined();
    expect(res.saml?.certificateEncrypted.iv).toBeDefined();
    expect(res.enforceSso).toBe(true);
  });

  it('should generate PKCE code challenges and state nonce on login initiation', async () => {
    // Reconfigure as OIDC
    await enterpriseSsoService.configureSso(orgId, {
      providerType: 'oidc',
      oidc: {
        issuer: 'https://accounts.google.com',
        clientId: 'voxera-client-id',
        clientSecret: 'super-secret-key-123',
      },
    });

    const init = await enterpriseSsoService.initiateLogin('acme-corp');
    expect(init.providerType).toBe('oidc');
    expect(init.redirectUrl).toContain('client_id=voxera-client-id');
    expect(init.redirectUrl).toContain('code_challenge=');
    expect(init.state).toBeDefined();
    expect(init.nonce).toBeDefined();
  });

  describe('SAML callback security', () => {
    const forgedAssertion = Buffer.from(
      '<samlp:Response><saml:Assertion><saml:Subject><saml:NameID>ceo@acme.com</saml:NameID></saml:Subject></saml:Assertion></samlp:Response>'
    ).toString('base64');

    afterEach(() => {
      (SAML.prototype.validatePostResponseAsync as jest.Mock).mockRestore?.();
    });

    beforeEach(async () => {
      await enterpriseSsoService.configureSso(orgId, {
        providerType: 'saml',
        enabled: true,
        saml: {
          entityId: 'https://idp.acme.com',
          ssoUrl: 'https://idp.acme.com/sso',
          certificate: 'MIIC-test-certificate',
          audience: 'https://api.voxera.io/saml/metadata',
        },
      } as any);
    });

    it('refuses an email-only callback with no identity-provider assertion', async () => {
      await expect(
        enterpriseSsoService.handleCallback({ organizationId: orgId, email: 'sso.engineer@acme.com' })
      ).rejects.toThrow(/SAML assertion/);
    });

    it('refuses a forged, unsigned assertion (account takeover attempt)', async () => {
      await expect(
        enterpriseSsoService.handleCallback({ organizationId: orgId, SAMLResponse: forgedAssertion })
      ).rejects.toThrow(/could not be verified/);
      expect(AuditLogModel.create).not.toHaveBeenCalledWith(expect.objectContaining({ action: 'enterprise.sso.login' }));
    });

    it('refuses a valid assertion for an email domain the organization has not verified', async () => {
      jest
        .spyOn(SAML.prototype, 'validatePostResponseAsync')
        .mockResolvedValue({ profile: { nameID: 'someone@gmail.com', issuer: 'https://idp.acme.com' }, loggedOut: false } as any);

      await expect(
        enterpriseSsoService.handleCallback({ organizationId: orgId, SAMLResponse: 'signed' })
      ).rejects.toThrow(/gmail\.com requires that domain to be verified/);
    });

    it('provisions the user for a verified assertion on a verified domain and emits an audit trail', async () => {
      const { domain } = await enterpriseDomainService.addDomain(orgId, 'sso.acme.io', 'dns_txt');
      (domain as any).status = 'verified';
      jest.spyOn(SAML.prototype, 'validatePostResponseAsync').mockResolvedValue({
        profile: { nameID: 'sso.engineer@sso.acme.io', issuer: 'https://idp.acme.com', firstName: 'Alice' },
        loggedOut: false,
      } as any);

      const callbackRes = await enterpriseSsoService.handleCallback({ organizationId: orgId, SAMLResponse: 'signed' });

      expect(callbackRes.user.email).toBe('sso.engineer@sso.acme.io');
      expect(callbackRes).toHaveProperty('accessToken');
      expect(AuditLogModel.create).toHaveBeenCalledWith(expect.objectContaining({ action: 'enterprise.sso.login' }));
    });
  });

  it('should register domain with DNS challenge and prevent collision', async () => {
    const domainRes = await enterpriseDomainService.addDomain(orgId, 'acme.com', 'dns_txt');
    expect(domainRes.domain.domain).toBe('acme.com');
    expect(domainRes.verificationToken).toContain('voxera-verification-');
    expect(domainRes.dnsRecord.name).toBe('_voxera-challenge.acme.com');

    // Attempting same domain from another org should throw ConflictError
    await expect(enterpriseDomainService.addDomain('other-org', 'acme.com')).rejects.toThrow(
      'already claimed'
    );
  });
});
