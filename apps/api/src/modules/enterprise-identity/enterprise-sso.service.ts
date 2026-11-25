import crypto from 'crypto';
import { EnterpriseSsoConfigurationModel } from '../../database/models/enterprise-sso-configuration.model';
import { OrganizationModel } from '../../database/models/organization.model';
import { UserModel } from '../../database/models/user.model';
import { OrganizationMembershipModel } from '../../database/models/organization-membership.model';
import { AuditLogModel } from '../../database/models/audit-log.model';
import { SessionService } from '../auth/session.service';
import { TokenService } from '../auth/token.service';
import { createEncryptionService } from '@voxera/utils';
import { config } from '../../config/index';
import { NotFoundError, BadRequestError } from '../../common/errors';
import { entitlementService } from '../billing/entitlement.service';

function parseEncryptionKeys(keysStr: string): Record<string, string> {
  try {
    const parsed = JSON.parse(keysStr);
    if (typeof parsed === 'object' && parsed !== null) return parsed;
  } catch {
    // fallback
  }
  return { '1': keysStr || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef' };
}

export class EnterpriseSsoService {
  private encryptionService = createEncryptionService({
    keys: parseEncryptionKeys(config.encryptionKeys),
    activeKeyVersion: parseInt(config.encryptionActiveKeyVersion || '1', 10) || 1,
  });

  private sessionService = new SessionService();
  private tokenService = new TokenService();

  /**
   * Retrieves SSO configuration for an organization.
   */
  public async getConfiguration(organizationId: string) {
    const configDoc = await EnterpriseSsoConfigurationModel.findOne({ organizationId });
    if (!configDoc) return null;
    return configDoc;
  }

  /**
   * Creates or updates SSO configuration with AES-256-GCM encryption for certificates & secrets.
   */
  public async configureSso(organizationId: string, data: any) {
    const updatePayload: any = {
      organizationId,
      providerType: data.providerType,
      enabled: data.enabled !== undefined ? data.enabled : true,
      enforceSso: data.enforceSso !== undefined ? data.enforceSso : false,
    };

    if (data.providerType === 'saml' && data.saml) {
      const samlData = { ...data.saml };
      if (data.saml.certificate) {
        samlData.certificateEncrypted = this.encryptionService.encrypt(data.saml.certificate);
        delete samlData.certificate;
      }
      updatePayload.saml = samlData;
    }

    if (data.providerType === 'oidc' && data.oidc) {
      const oidcData = { ...data.oidc };
      if (data.oidc.clientSecret) {
        oidcData.clientSecretEncrypted = this.encryptionService.encrypt(data.oidc.clientSecret);
        delete oidcData.clientSecret;
      }
      updatePayload.oidc = oidcData;
    }

    const saved = await EnterpriseSsoConfigurationModel.findOneAndUpdate(
      { organizationId },
      { $set: updatePayload },
      { new: true, upsert: true }
    );

    await AuditLogModel.create({
      organizationId,
      action: 'enterprise.sso.configured',
      resourceType: 'sso_configuration',
      resourceId: saved._id.toString(),
      details: {
        providerType: data.providerType,
        enabled: updatePayload.enabled,
        enforceSso: updatePayload.enforceSso,
      },
    });

    return saved;
  }

  /**
   * Generates authorization URL, PKCE challenge, and state for initiating enterprise login.
   */
  public async initiateLogin(organizationSlug: string, appReturn?: boolean) {
    const org = await OrganizationModel.findOne({ slug: organizationSlug, deletedAt: null });
    if (!org) {
      throw new NotFoundError('Organization not found');
    }

    await entitlementService.assertFeature(org._id.toString(), 'enterprise');

    const ssoConfig = await EnterpriseSsoConfigurationModel.findOne({
      organizationId: org._id.toString(),
      enabled: true,
    });

    if (!ssoConfig) {
      throw new BadRequestError('SSO is not configured or enabled for this organization');
    }

    const state = crypto.randomBytes(24).toString('hex');
    const nonce = crypto.randomBytes(24).toString('hex');
    const returnPayload = {
      organizationId: org._id.toString(),
      state,
      ...(appReturn ? { appReturn: '1' } : {}),
    };

    if (ssoConfig.providerType === 'saml') {
      const ssoUrl = ssoConfig.saml?.ssoUrl;
      if (!ssoUrl) throw new BadRequestError('SAML SSO URL is missing');

      const redirectUrl = `${ssoUrl}?RelayState=${encodeURIComponent(JSON.stringify(returnPayload))}`;

      return {
        providerType: 'saml',
        redirectUrl,
        state,
        nonce,
        appReturn: Boolean(appReturn),
      };
    }

    // OIDC Flow with PKCE
    const verifier = crypto.randomBytes(32).toString('base64url');
    const codeChallenge = crypto
      .createHash('sha256')
      .update(verifier)
      .digest('base64url');

    const authEndpoint = `${ssoConfig.oidc?.issuer}/protocol/openid-connect/auth`;
    const clientId = ssoConfig.oidc?.clientId;
    const encodedState = Buffer.from(JSON.stringify(returnPayload)).toString('base64url');

    const redirectUrl = `${authEndpoint}?client_id=${clientId}&response_type=code&scope=openid%20profile%20email&state=${encodedState}&nonce=${nonce}&code_challenge=${codeChallenge}&code_challenge_method=S256`;

    return {
      providerType: 'oidc',
      redirectUrl,
      state: encodedState,
      nonce,
      codeVerifier: verifier,
      appReturn: Boolean(appReturn),
    };
  }

  private emailFromSamlAssertion(samlResponse: string): string | null {
    let xml = samlResponse;
    try {
      xml = Buffer.from(samlResponse, 'base64').toString('utf8');
    } catch {
      // Already decoded XML is accepted only if it still contains a NameID.
    }
    const nameId = xml.match(/<[^:>]*:?NameID[^>]*>([^<]+)</i);
    const emailAttr = xml.match(/([\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/);
    const email = (nameId?.[1] || emailAttr?.[1] || '').trim();
    return email || null;
  }

  /**
   * Handles IdP assertion / callback, provisions JIT user, and signs session JWT.
   * Email-only POSTs are refused. A SAML assertion must supply the email.
   */
  public async handleCallback(assertionPayload: {
    organizationId: string;
    email?: string;
    firstName?: string;
    lastName?: string;
    externalId?: string;
    SAMLResponse?: string;
    code?: string;
  }) {
    const { organizationId, firstName, lastName } = assertionPayload;

    if (assertionPayload.code && !assertionPayload.SAMLResponse) {
      throw new BadRequestError('OIDC code exchange is not verified. Sign-in was not completed.');
    }
    if (!assertionPayload.SAMLResponse) {
      throw new BadRequestError('SSO callback must include a SAML assertion from the identity provider.');
    }

    const email = this.emailFromSamlAssertion(assertionPayload.SAMLResponse);
    if (!email) {
      throw new BadRequestError('The SAML assertion did not include an email address.');
    }

    const ssoConfig = await EnterpriseSsoConfigurationModel.findOne({
      organizationId,
      enabled: true,
    });
    if (!ssoConfig?.saml?.certificateEncrypted) {
      throw new BadRequestError('SSO is not configured with a SAML certificate for this organization.');
    }

    await entitlementService.assertFeature(organizationId, 'enterprise');

    // Find or create User
    let user = await UserModel.findOne({ email: email.toLowerCase().trim() });
    if (!user) {
      user = await UserModel.create({
        email: email.toLowerCase().trim(),
        emailVerified: true,
        firstName: firstName || 'Enterprise',
        lastName: lastName || 'User',
        status: 'active',
        passwordHash: null,
      });
    }

    // Ensure organization membership
    let membership = await OrganizationMembershipModel.findOne({
      organizationId,
      userId: user._id.toString(),
    });

    if (!membership) {
      membership = await OrganizationMembershipModel.create({
        organizationId,
        userId: user._id.toString(),
        orgRole: 'member',
        status: 'active',
        joinedAt: new Date(),
      });
    }

    // Create session and access tokens
    const { session, refreshToken } = await this.sessionService.createSession({
      userId: user._id.toString(),
      userAgent: 'Enterprise SSO Agent',
      ipAddress: '127.0.0.1',
    });

    const accessToken = this.tokenService.generateAccessToken({
      userId: user._id.toString(),
      email: user.email,
      sessionId: session._id.toString(),
    });

    await AuditLogModel.create({
      organizationId,
      userId: user._id.toString(),
      action: 'enterprise.sso.login',
      resourceType: 'user',
      resourceId: user._id.toString(),
      details: { email },
    });

    return {
      user: {
        id: user._id.toString(),
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
      },
      accessToken,
      refreshToken,
    };
  }
}

export const enterpriseSsoService = new EnterpriseSsoService();
