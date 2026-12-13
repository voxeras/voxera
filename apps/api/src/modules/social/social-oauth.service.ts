import { createHmac, createHash, randomBytes } from 'crypto';
import { providerRegistry, ProviderRegistry } from './provider-registry.service';
import { SocialConnectionSessionModel } from '@voxera/db/models/social-connection-session.model';
import { OutboxEventModel } from '@voxera/db/models/outbox-event.model';
import { encryptionService } from '../../common/services/encryption.service';
import { config } from '../../config/index';
import { EVENT_TYPES } from '@voxera/constants';
import {
  SocialOAuthStateInvalidError,
  SocialOAuthStateExpiredError,
} from '@voxera/social';
import type { AuthenticatedUser, TenantContext } from '@voxera/types';
import type { OAuthStatePayload, DiscoveryResult } from '@voxera/social';
import { randomUUID } from 'crypto';
import type { SocialConnectionSession, SocialProviderType } from '@voxera/types';

export class SocialOAuthService {
  private readonly STATE_TTL_MS = 15 * 60 * 1000; // 15 minutes
  private readonly SESSION_TTL_MS = 60 * 60 * 1000; // 1 hour

  constructor(private readonly registry: ProviderRegistry = providerRegistry) {}

  /**
   * Generates a signed OAuth state token and returns the provider authorization redirect URL.
   */
  async getAuthorizationUrl(
    provider: string,
    user: AuthenticatedUser,
    tenantContext: TenantContext,
    workspaceIds?: string[],
    scopes?: string[],
    context?: Record<string, string>
  ): Promise<{ authorizationUrl: string; state: string }> {
    const adapter = this.registry.getOrThrowIfUnconfigured(provider);
    const prepared = adapter.prepareOAuth ? await adapter.prepareOAuth({ context }) : {};

    // Generate state payload
    const nonce = randomBytes(16).toString('hex');
    const codeVerifier = prepared.codeVerifier || (provider === 'x' ? randomBytes(32).toString('base64url') : undefined);
    const codeChallenge = codeVerifier
      ? createHash('sha256').update(codeVerifier).digest('base64url')
      : undefined;

    const statePayload: OAuthStatePayload = {
      userId: user.id,
      organizationId: tenantContext.organizationId,
      intendedWorkspaceIds: workspaceIds || (tenantContext.workspaceId ? [tenantContext.workspaceId] : []),
      provider: (provider.toLowerCase() || adapter.provider) as any,
      nonce,
      issuedAt: Date.now(),
      expiresAt: Date.now() + this.STATE_TTL_MS,
      codeVerifier,
      oauthContext: {
        ...(prepared.oauthContext || {}),
        ...(context?.appReturn === '1' ? { appReturn: '1' } : {}),
      },
    };

    const stateString = this.signState(statePayload);

    const authorizationUrl = await adapter.getAuthorizationUrl({
      state: stateString,
      scopes,
      codeChallenge,
      codeChallengeMethod: codeVerifier ? 'S256' : undefined,
      oauthContext: prepared.oauthContext,
    });

    // Write transactional outbox event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.SOCIAL.CONNECTION_STARTED,
      payload: {
        provider,
        organizationId: tenantContext.organizationId,
        userId: user.id,
        intendedWorkspaceIds: statePayload.intendedWorkspaceIds,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'social-oauth-service',
        organizationId: tenantContext.organizationId,
        userId: user.id,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return {
      authorizationUrl,
      state: stateString,
    };
  }

  /**
   * Verifies OAuth state, exchanges code for tokens, discovers accounts, and creates a secure connection session.
   */
  async handleCallback(provider: string, code: string, stateString: string) {
    const statePayload = this.verifyState(stateString);

    const norm = (p: string) =>
      p === 'instagram' || p === 'facebook'
        ? 'meta'
        : p === 'twitter'
        ? 'x'
        : (p || '').toLowerCase();

    if (
      statePayload.provider !== provider &&
      norm(statePayload.provider) !== norm(provider)
    ) {
      throw new SocialOAuthStateInvalidError('OAuth state provider mismatch');
    }

    const adapter = this.registry.getOrThrowIfUnconfigured(provider);

    // 1. Exchange code for tokens
    const tokens = await adapter.exchangeAuthorizationCode({
      code,
      state: stateString,
      codeVerifier: statePayload.codeVerifier,
      oauthContext: statePayload.oauthContext,
    });

    // 2. Discover accessible accounts
    const grantedScopes = tokens.scope
      ? tokens.scope.split(/[,\s]+/).filter(Boolean)
      : undefined;
    const raw = tokens.rawResponse || {};
    const discovery = await adapter.discoverAccounts({
      credentials: {
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        expiresAt: tokens.expiresIn ? new Date(Date.now() + tokens.expiresIn * 1000) : undefined,
        scopes: grantedScopes,
        tokenMetadata: {
          did: raw.did,
          pds: raw.pds,
          dpopPrivateJwk: raw.privateJwk,
          dpopPublicJwk: raw.publicJwk,
          instance: raw.instance,
          clientId: raw.clientId,
          clientSecret: raw.clientSecret,
        },
      },
      requestedScopes: grantedScopes,
      userId: statePayload.userId,
      organizationId: statePayload.organizationId,
    });

    // 3. Encrypt temporary credentials for session storage
    const sessionCredentials = {
      primary: discovery.primaryCredentials,
      accountMap: discovery.accountCredentialsMap || {},
    };

    const encryptedTempCredentials = encryptionService.encrypt(
      JSON.stringify(sessionCredentials)
    );

    // 4. Create server-side connection session (1 hour TTL)
    const session = await SocialConnectionSessionModel.create({
      organizationId: statePayload.organizationId,
      userId: statePayload.userId,
      provider: adapter.provider,
      encryptedTempCredentials,
      discoveredAccounts: discovery.accounts as unknown as SocialConnectionSession['discoveredAccounts'],
      requestedWorkspaceIds: statePayload.intendedWorkspaceIds || [],
      status: 'pending',
      expiresAt: new Date(Date.now() + this.SESSION_TTL_MS),
    });

    // 5. Emit outbox events
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.SOCIAL.CONNECTION_COMPLETED,
      payload: {
        provider,
        organizationId: statePayload.organizationId,
        userId: statePayload.userId,
        sessionId: session._id.toString(),
        discoveredAccountCount: discovery.accounts.length,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'social-oauth-service',
        organizationId: statePayload.organizationId,
        userId: statePayload.userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    await OutboxEventModel.create({
      eventType: EVENT_TYPES.SOCIAL.ACCOUNT_DISCOVERED,
      payload: {
        provider,
        organizationId: statePayload.organizationId,
        sessionId: session._id.toString(),
        accounts: discovery.accounts.map((a) => ({
          providerAccountId: a.providerAccountId,
          username: a.username,
          displayName: a.displayName,
          accountType: a.providerAccountType,
        })),
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'social-oauth-service',
        organizationId: statePayload.organizationId,
        userId: statePayload.userId,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    // Return sanitized metadata only — NO raw secrets exposed
    return {
      sessionId: session._id.toString(),
      provider: adapter.provider,
      discoveredAccounts: discovery.accounts as unknown as SocialConnectionSession['discoveredAccounts'],
      requestedWorkspaceIds: session.requestedWorkspaceIds,
      appReturn: statePayload.oauthContext?.appReturn === '1',
    };
  }

  async persistDiscovery(input: {
    provider: string;
    userId: string;
    organizationId: string;
    workspaceIds?: string[];
    discovery: DiscoveryResult;
  }) {
    const encryptedTempCredentials = encryptionService.encrypt(
      JSON.stringify({
        primary: input.discovery.primaryCredentials,
        accountMap: input.discovery.accountCredentialsMap || {},
      })
    );
    const session = await SocialConnectionSessionModel.create({
      organizationId: input.organizationId,
      userId: input.userId,
      provider: input.provider as SocialProviderType,
      encryptedTempCredentials,
      discoveredAccounts: input.discovery.accounts as unknown as SocialConnectionSession['discoveredAccounts'],
      requestedWorkspaceIds: input.workspaceIds || [],
      status: 'pending',
      expiresAt: new Date(Date.now() + this.SESSION_TTL_MS),
    });
    return {
      sessionId: session._id.toString(),
      provider: input.provider,
      discoveredAccounts: input.discovery.accounts,
      requestedWorkspaceIds: input.workspaceIds || [],
    };
  }

  /**
   * Retrieves discovery session by ID (validates tenant context).
   */
  async getSessionById(sessionId: string, organizationId: string) {
    const session = await SocialConnectionSessionModel.findOne({
      _id: sessionId,
      organizationId,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });

    if (!session) {
      throw new SocialOAuthStateInvalidError('Connection session not found or has expired');
    }

    return {
      sessionId: session._id.toString(),
      provider: session.provider,
      discoveredAccounts: session.discoveredAccounts,
      requestedWorkspaceIds: session.requestedWorkspaceIds,
      expiresAt: session.expiresAt,
    };
  }

  private signState(payload: OAuthStatePayload): string {
    const json = JSON.stringify(payload);
    const base64 = Buffer.from(json).toString('base64url');
    const signature = createHmac('sha256', config.jwtSecret)
      .update(base64)
      .digest('base64url');
    return `${base64}.${signature}`;
  }

  private verifyState(stateString: string): OAuthStatePayload {
    if (!stateString || !stateString.includes('.')) {
      throw new SocialOAuthStateInvalidError('Invalid OAuth state format');
    }

    const [base64, signature] = stateString.split('.');
    const expectedSignature = createHmac('sha256', config.jwtSecret)
      .update(base64)
      .digest('base64url');

    if (signature !== expectedSignature) {
      throw new SocialOAuthStateInvalidError('OAuth state signature verification failed (CSRF attempt)');
    }

    try {
      const json = Buffer.from(base64, 'base64url').toString('utf8');
      const payload = JSON.parse(json) as OAuthStatePayload;

      if (Date.now() > payload.expiresAt) {
        throw new SocialOAuthStateExpiredError('OAuth state token has expired');
      }

      return payload;
    } catch (error: any) {
      if (error instanceof SocialOAuthStateExpiredError) throw error;
      throw new SocialOAuthStateInvalidError('Malformed OAuth state data');
    }
  }
}

export const socialOAuthService = new SocialOAuthService();
