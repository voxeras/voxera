import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { SocialAccountConnectionModel } from '../../database/models/social-account-connection.model';
import { SocialProviderCredentialModel } from '../../database/models/social-provider-credential.model';
import { SocialConnectionSessionModel } from '../../database/models/social-connection-session.model';
import { WorkspaceModel } from '../../database/models/workspace.model';
import { OutboxEventModel } from '../../database/models/outbox-event.model';
import { encryptionService } from '../../common/services/encryption.service';
import { providerRegistry, ProviderRegistry } from './provider-registry.service';
import { EVENT_TYPES } from '@voxera/constants';
import {
  SocialAccountNotFoundError,
  SocialAccountOwnedByAnotherOrganizationError,
  SocialConnectionSessionNotFoundError,
  SocialConnectionSessionExpiredError,
  resolveAccountCapabilities,
} from '@voxera/social';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { randomUUID } from 'crypto';
import type { AuthenticatedUser, TenantContext } from '@voxera/types';
import type { ConfirmConnectionSessionInput } from '@voxera/validation';

export class SocialAccountService {
  constructor(private readonly registry: ProviderRegistry = providerRegistry) {}

  /**
   * Confirms selected accounts from a discovery session and commits canonical accounts, credentials, and workspace connections.
   */
  async confirmConnectionSession(
    sessionId: string,
    user: AuthenticatedUser,
    tenantContext: TenantContext,
    input: ConfirmConnectionSessionInput
  ) {
    const session = await SocialConnectionSessionModel.findOne({
      _id: sessionId,
      organizationId: tenantContext.organizationId,
    });

    if (!session) {
      throw new SocialConnectionSessionNotFoundError('Connection session not found');
    }

    if (session.status === 'consumed' || session.status === 'expired') {
      throw new SocialConnectionSessionExpiredError('Connection session has already been used or expired');
    }

    if (Date.now() > session.expiresAt.getTime()) {
      session.status = 'expired';
      await session.save();
      throw new SocialConnectionSessionExpiredError('Connection session has expired');
    }

    // Verify session user or org admin
    if (session.userId !== user.id && tenantContext.orgRole === 'member') {
      throw new ForbiddenError('Only the user who initiated connection can confirm it');
    }

    // Decrypt session credentials
    const decryptedJson = encryptionService.decrypt(session.encryptedTempCredentials as any);
    const sessionCredentials = JSON.parse(decryptedJson);

    const confirmedAccounts: any[] = [];

    for (const requestedAccId of input.accountIds) {
      const discoveredAcc = session.discoveredAccounts.find(
        (a: any) => a.providerAccountId === requestedAccId
      );

      if (!discoveredAcc) continue;

      // 1. CANONICAL OWNERSHIP RULE:
      // Verify whether this (provider + providerAccountId) already belongs to another organization!
      const existingAccount = await SocialProviderAccountModel.findOne({
        provider: discoveredAcc.provider,
        providerAccountId: discoveredAcc.providerAccountId,
      });

      let canonicalAccount: any;

      if (existingAccount) {
        if (existingAccount.organizationId !== tenantContext.organizationId) {
          throw new SocialAccountOwnedByAnotherOrganizationError(
            `This ${discoveredAcc.provider} account (${discoveredAcc.displayName}) is already connected to another organization.`
          );
        }

        // Account belongs to current organization: update & reactivate
        existingAccount.username = discoveredAcc.username;
        existingAccount.displayName = discoveredAcc.displayName;
        existingAccount.profilePictureUrl = discoveredAcc.profilePictureUrl;
        existingAccount.profileUrl = discoveredAcc.profileUrl;
        existingAccount.metadata = discoveredAcc.metadata;
        existingAccount.capabilities = discoveredAcc.capabilities;
        existingAccount.status = 'active';
        existingAccount.disconnectedAt = null;
        existingAccount.lastSyncedAt = new Date();
        canonicalAccount = await existingAccount.save();
      } else {
        // Create new canonical account
        canonicalAccount = await SocialProviderAccountModel.create({
          organizationId: tenantContext.organizationId,
          provider: discoveredAcc.provider,
          providerAccountId: discoveredAcc.providerAccountId,
          providerAccountType: discoveredAcc.providerAccountType,
          username: discoveredAcc.username,
          displayName: discoveredAcc.displayName,
          profilePictureUrl: discoveredAcc.profilePictureUrl,
          profileUrl: discoveredAcc.profileUrl,
          metadata: discoveredAcc.metadata,
          capabilities: discoveredAcc.capabilities,
          status: 'active',
          connectedAt: new Date(),
          createdBy: user.id,
        });
      }

      const socialAccountId = canonicalAccount._id.toString();

      // 2. Persist Encrypted Credentials
      const cred =
        sessionCredentials.accountMap?.[discoveredAcc.providerAccountId] ||
        sessionCredentials.primary;

      if (cred && cred.accessToken) {
        const encryptedAccessToken = encryptionService.encrypt(cred.accessToken);

        await SocialProviderCredentialModel.findOneAndUpdate(
          {
            organizationId: tenantContext.organizationId,
            socialProviderAccountId: socialAccountId,
            credentialType: cred.credentialType || 'access_token',
          },
          {
            organizationId: tenantContext.organizationId,
            socialProviderAccountId: socialAccountId,
            provider: discoveredAcc.provider,
            credentialType: cred.credentialType || 'access_token',
            encryptedValue: encryptedAccessToken,
            encryptionKeyVersion: encryptedAccessToken.keyVersion,
            expiresAt: cred.expiresAt || null,
            refreshAfter: cred.refreshAfter || null,
            scopes: cred.scopes || [],
            tokenMetadata: cred.tokenMetadata || {},
            status: 'active',
            lastValidatedAt: new Date(),
            refreshFailureCount: 0,
          },
          { upsert: true, new: true }
        );
      }

      if (
        sessionCredentials.primary?.accessToken &&
        ['facebook', 'instagram', 'meta'].includes(String(discoveredAcc.provider))
      ) {
        const encryptedUserToken = encryptionService.encrypt(sessionCredentials.primary.accessToken);
        await SocialProviderCredentialModel.findOneAndUpdate(
          {
            organizationId: tenantContext.organizationId,
            socialProviderAccountId: socialAccountId,
            credentialType: 'user_token',
          },
          {
            organizationId: tenantContext.organizationId,
            socialProviderAccountId: socialAccountId,
            provider: discoveredAcc.provider,
            credentialType: 'user_token',
            encryptedValue: encryptedUserToken,
            encryptionKeyVersion: encryptedUserToken.keyVersion,
            expiresAt: sessionCredentials.primary.expiresAt || cred?.expiresAt || null,
            refreshAfter: sessionCredentials.primary.refreshAfter || cred?.refreshAfter || null,
            scopes: sessionCredentials.primary.scopes || cred?.scopes || [],
            tokenMetadata: {},
            status: 'active',
            lastValidatedAt: new Date(),
            refreshFailureCount: 0,
          },
          { upsert: true, new: true }
        );
      }

      try {
        const adapter = this.registry.get(discoveredAcc.provider);
        if (adapter.subscribeAppWebhooks && cred?.accessToken) {
          await adapter.subscribeAppWebhooks({
            credentials: cred,
            account: {
              providerAccountId: discoveredAcc.providerAccountId,
              providerAccountType: discoveredAcc.providerAccountType,
              linkedFacebookPageId:
                typeof discoveredAcc.metadata?.linkedFacebookPageId === 'string'
                  ? discoveredAcc.metadata.linkedFacebookPageId
                  : undefined,
            },
          });
        }
      } catch {
        // Page webhook subscription is best-effort so connect still succeeds
      }

      // 3. Create Workspace Connections
      const assignment = input.workspaceAssignments?.find(
        (wa) => wa.providerAccountId === requestedAccId
      );

      let targetWorkspaceIds = assignment?.workspaceIds || session.requestedWorkspaceIds || [];
      if (!targetWorkspaceIds || targetWorkspaceIds.length === 0) {
        if (tenantContext.workspaceId) {
          targetWorkspaceIds = [tenantContext.workspaceId];
        } else {
          const defaultWs = await WorkspaceModel.findOne({
            organizationId: tenantContext.organizationId,
            deletedAt: null,
          });
          if (defaultWs) {
            targetWorkspaceIds = [defaultWs._id.toString()];
          }
        }
      }

      for (const wsId of targetWorkspaceIds) {
        // Validate workspace belongs to current organization
        const ws = await WorkspaceModel.findOne({
          _id: wsId,
          organizationId: tenantContext.organizationId,
          deletedAt: null,
        });

        if (!ws) continue;

        await SocialAccountConnectionModel.findOneAndUpdate(
          {
            workspaceId: wsId,
            socialProviderAccountId: socialAccountId,
          },
          {
            organizationId: tenantContext.organizationId,
            workspaceId: wsId,
            socialProviderAccountId: socialAccountId,
            status: 'active',
            connectedBy: user.id,
            connectedAt: new Date(),
            disconnectedAt: null,
          },
          { upsert: true, new: true }
        );

        // Emit workspace connection event
        await OutboxEventModel.create({
          eventType: EVENT_TYPES.SOCIAL.ACCOUNT_WORKSPACE_CONNECTED,
          payload: {
            organizationId: tenantContext.organizationId,
            workspaceId: wsId,
            socialProviderAccountId: socialAccountId,
            provider: discoveredAcc.provider,
          },
          metadata: {
            eventId: randomUUID(),
            correlationId: randomUUID(),
            causationId: null,
            source: 'social-account-service',
            organizationId: tenantContext.organizationId,
            workspaceId: wsId,
            userId: user.id,
            timestamp: new Date(),
          },
          deliveryStatus: 'pending',
        });
      }

      // Emit canonical account connected event
      await OutboxEventModel.create({
        eventType: EVENT_TYPES.SOCIAL.ACCOUNT_CONNECTED,
        payload: {
          organizationId: tenantContext.organizationId,
          socialProviderAccountId: socialAccountId,
          provider: discoveredAcc.provider,
          providerAccountId: discoveredAcc.providerAccountId,
          username: discoveredAcc.username,
        },
        metadata: {
          eventId: randomUUID(),
          correlationId: randomUUID(),
          causationId: null,
          source: 'social-account-service',
          organizationId: tenantContext.organizationId,
          userId: user.id,
          timestamp: new Date(),
        },
        deliveryStatus: 'pending',
      });

      confirmedAccounts.push({
        id: socialAccountId,
        provider: canonicalAccount.provider,
        providerAccountId: canonicalAccount.providerAccountId,
        username: canonicalAccount.username,
        displayName: canonicalAccount.displayName,
        profilePictureUrl: canonicalAccount.profilePictureUrl,
        status: canonicalAccount.status,
        capabilities: canonicalAccount.capabilities,
      });
    }

    // Mark session consumed
    session.status = 'consumed';
    session.consumedAt = new Date();
    await session.save();

    return confirmedAccounts;
  }

  /**
   * Lists social provider accounts (scoped to organization and optionally filtered by workspace).
   */
  async listAccounts(organizationId: string, workspaceId?: string | null) {
    if (workspaceId) {
      const connections = await SocialAccountConnectionModel.find({
        organizationId,
        workspaceId,
        status: 'active',
      });

      const accountIds = connections.map((c) => c.socialProviderAccountId);
      const accounts = await SocialProviderAccountModel.find({
        _id: { $in: accountIds },
        organizationId,
        deletedAt: null,
      });

      if (accounts.length > 0) {
        return accounts.map((a) => this.sanitizeAccount(a));
      }

      // Graceful fallback: If no explicit workspace connection exists yet, return organization accounts
      const orgAccounts = await SocialProviderAccountModel.find({
        organizationId,
        deletedAt: null,
      }).sort({ createdAt: -1 });

      return orgAccounts.map((a) => this.sanitizeAccount(a));
    }

    const accounts = await SocialProviderAccountModel.find({
      organizationId,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    return accounts.map((a) => this.sanitizeAccount(a));
  }

  /**
   * Retrieves active workspace connections for a social account.
   */
  async getAccountConnections(organizationId: string, socialAccountId: string) {
    return SocialAccountConnectionModel.find({
      organizationId,
      socialProviderAccountId: socialAccountId,
      status: 'active',
    });
  }

  /**
   * Retrieves single social account details along with active workspace connections.
   */
  async getAccountById(organizationId: string, socialAccountId: string) {
    const account = await SocialProviderAccountModel.findOne({
      _id: socialAccountId,
      organizationId,
      deletedAt: null,
    });

    if (!account) {
      throw new SocialAccountNotFoundError('Social provider account not found');
    }

    const connections = await SocialAccountConnectionModel.find({
      socialProviderAccountId: socialAccountId,
      organizationId,
      status: 'active',
    });

    return {
      ...this.sanitizeAccount(account),
      connectedWorkspaceIds: connections.map((c) => c.workspaceId),
    };
  }

  /**
   * Assigns an account to an additional workspace within the same organization.
   */
  async assignWorkspace(
    organizationId: string,
    socialAccountId: string,
    workspaceId: string,
    user: AuthenticatedUser
  ) {
    const account = await this.getAccountById(organizationId, socialAccountId);

    const ws = await WorkspaceModel.findOne({
      _id: workspaceId,
      organizationId,
      deletedAt: null,
    });

    if (!ws) {
      throw new NotFoundError('Workspace not found in this organization');
    }

    const connection = await SocialAccountConnectionModel.findOneAndUpdate(
      {
        organizationId,
        workspaceId,
        socialProviderAccountId: socialAccountId,
      },
      {
        organizationId,
        workspaceId,
        socialProviderAccountId: socialAccountId,
        status: 'active',
        connectedBy: user.id,
        connectedAt: new Date(),
        disconnectedAt: null,
      },
      { upsert: true, new: true }
    );

    // Emit event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.SOCIAL.ACCOUNT_WORKSPACE_CONNECTED,
      payload: {
        organizationId,
        workspaceId,
        socialProviderAccountId: socialAccountId,
        provider: account.provider,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'social-account-service',
        organizationId,
        workspaceId,
        userId: user.id,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });

    return connection;
  }

  /**
   * Removes workspace connection for a social account (preserves other workspaces).
   */
  async removeWorkspaceAssignment(
    organizationId: string,
    socialAccountId: string,
    workspaceId: string,
    user: AuthenticatedUser
  ) {
    const connection = await SocialAccountConnectionModel.findOne({
      organizationId,
      workspaceId,
      socialProviderAccountId: socialAccountId,
    });

    if (!connection) {
      throw new NotFoundError('Workspace connection not found');
    }

    connection.status = 'disconnected';
    connection.disconnectedAt = new Date();
    await connection.save();

    // Emit event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.SOCIAL.ACCOUNT_WORKSPACE_DISCONNECTED,
      payload: {
        organizationId,
        workspaceId,
        socialProviderAccountId: socialAccountId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'social-account-service',
        organizationId,
        workspaceId,
        userId: user.id,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });
  }

  /**
   * Organization-level disconnect of a social account.
   */
  async disconnectAccount(
    organizationId: string,
    socialAccountId: string,
    user: AuthenticatedUser
  ) {
    const account = await SocialProviderAccountModel.findOne({
      _id: socialAccountId,
      organizationId,
    });

    if (!account) {
      throw new SocialAccountNotFoundError('Social account not found');
    }

    account.status = 'disconnected';
    account.disconnectedAt = new Date();
    await account.save();

    // Disconnect all workspace connections
    await SocialAccountConnectionModel.updateMany(
      { organizationId, socialProviderAccountId: socialAccountId },
      { status: 'disconnected', disconnectedAt: new Date() }
    );

    // Revoke credentials status
    await SocialProviderCredentialModel.updateMany(
      { organizationId, socialProviderAccountId: socialAccountId },
      { status: 'revoked' }
    );

    // Emit outbox event
    await OutboxEventModel.create({
      eventType: EVENT_TYPES.SOCIAL.ACCOUNT_DISCONNECTED,
      payload: {
        organizationId,
        socialProviderAccountId: socialAccountId,
        provider: account.provider,
        providerAccountId: account.providerAccountId,
      },
      metadata: {
        eventId: randomUUID(),
        correlationId: randomUUID(),
        causationId: null,
        source: 'social-account-service',
        organizationId,
        userId: user.id,
        timestamp: new Date(),
      },
      deliveryStatus: 'pending',
    });
  }

  /**
   * Validates account credentials against the external provider API.
   */
  async validateAccountCredentials(organizationId: string, socialAccountId: string) {
    const account = await SocialProviderAccountModel.findOne({
      _id: socialAccountId,
      organizationId,
    });

    if (!account) {
      throw new SocialAccountNotFoundError('Social account not found');
    }

    const credentialDoc = await SocialProviderCredentialModel.findOne({
      organizationId,
      socialProviderAccountId: socialAccountId,
    });

    if (!credentialDoc) {
      return { isValid: false, error: 'No active credentials found for this account' };
    }

    const decryptedToken = encryptionService.decrypt(credentialDoc.encryptedValue as any);
    const adapter = this.registry.get(account.provider);

    const validationResult = await adapter.validateCredentials({
      accessToken: decryptedToken,
    });

    credentialDoc.lastValidatedAt = new Date();
    if (!validationResult.isValid) {
      credentialDoc.status = 'invalid';
      account.status = 'invalid';
      await account.save();
    } else {
      credentialDoc.status = 'active';
      if (account.status === 'invalid' || account.status === 'error') {
        account.status = 'active';
        await account.save();
      }
    }
    await credentialDoc.save();

    return validationResult;
  }

  async connectSandboxAccount(
    organizationId: string,
    workspaceId: string | undefined,
    user: AuthenticatedUser,
    data: {
      provider: string;
      username?: string;
      displayName?: string;
      profilePictureUrl?: string;
      metadata?: Record<string, any>;
    }
  ) {
    const provider = data.provider.toLowerCase();
    const username =
      data.username ||
      (provider === 'youtube'
        ? 'voxera_studio'
        : provider === 'instagram'
        ? 'voxera.official'
        : `voxera_${provider}`);
    const displayName =
      data.displayName ||
      (provider === 'youtube'
        ? 'Voxera YouTube Studio'
        : provider === 'instagram'
        ? 'Voxera Official Instagram'
        : `Voxera ${provider.charAt(0).toUpperCase() + provider.slice(1)}`);
    const providerAccountId = `sb_${provider}_${randomUUID().replace(/-/g, '').slice(0, 12)}`;

    // Create or reactivate canonical account
    let canonicalAccount = await SocialProviderAccountModel.findOne({
      organizationId,
      provider,
      providerAccountId,
    });

    if (!canonicalAccount) {
      canonicalAccount = await SocialProviderAccountModel.create({
        organizationId,
        provider,
        providerAccountId,
        providerAccountType: provider === 'youtube' ? 'channel' : 'page',
        username,
        displayName,
        profilePictureUrl:
          data.profilePictureUrl ||
          (provider === 'youtube'
            ? 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=150&auto=format&fit=crop'
            : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop'),
        metadata: data.metadata || {
          followersCount: provider === 'youtube' ? 14200 : 48500,
          subscriberCount: provider === 'youtube' ? 14200 : 0,
          subscribersCount: provider === 'youtube' ? 14200 : 0,
          postsCount: 124,
          totalViews: provider === 'youtube' ? 385000 : 0,
        },
        capabilities: resolveAccountCapabilities(
          provider,
          provider === 'youtube'
            ? 'youtube_channel'
            : provider === 'instagram'
            ? 'instagram_business'
            : 'page'
        ),
        status: 'active',
        connectedAt: new Date(),
        createdBy: user.id,
      });
    }

    let targetWorkspaceId = workspaceId;
    if (!targetWorkspaceId) {
      const defaultWs = await WorkspaceModel.findOne({
        organizationId,
        deletedAt: null,
      });
      targetWorkspaceId = defaultWs?._id?.toString();
    }

    if (targetWorkspaceId) {
      await SocialAccountConnectionModel.findOneAndUpdate(
        {
          workspaceId: targetWorkspaceId,
          socialProviderAccountId: canonicalAccount._id.toString(),
        },
        {
          organizationId,
          workspaceId: targetWorkspaceId,
          socialProviderAccountId: canonicalAccount._id.toString(),
          status: 'active',
          connectedBy: user.id,
          connectedAt: new Date(),
          disconnectedAt: null,
        },
        { upsert: true, new: true }
      );
    }

    return this.sanitizeAccount(canonicalAccount);
  }

  /**
   * Re-discovers Facebook Pages and linked Instagram accounts using a stored user token.
   * Creates a pending connection session so the client can confirm new Pages.
   */
  async refreshMetaDiscovery(user: AuthenticatedUser, tenantContext: TenantContext) {
    const accounts = await SocialProviderAccountModel.find({
      organizationId: tenantContext.organizationId,
      provider: { $in: ['facebook', 'instagram', 'meta'] },
      status: 'active',
      deletedAt: null,
    });

    if (accounts.length === 0) {
      throw new BadRequestError(
        'Connect Facebook or Instagram first, then refresh to pick up new Pages.'
      );
    }

    let adapterProvider = 'facebook';
    let userCredentials: { accessToken: string; scopes?: string[] } | null = null;

    for (const account of accounts) {
      const userTokenDoc = await SocialProviderCredentialModel.findOne({
        organizationId: tenantContext.organizationId,
        socialProviderAccountId: account._id.toString(),
        credentialType: 'user_token',
        status: 'active',
      });
      if (!userTokenDoc) continue;

      userCredentials = {
        accessToken: encryptionService.decrypt(userTokenDoc.encryptedValue),
        scopes: userTokenDoc.scopes,
      };
      adapterProvider = account.provider === 'instagram' ? 'instagram' : 'facebook';
      break;
    }

    if (!userCredentials) {
      throw new BadRequestError(
        'Reconnect Facebook to refresh Pages. Voxera needs a Facebook user token to list Pages created after the last connect.'
      );
    }

    const adapter = this.registry.getOrThrowIfUnconfigured(adapterProvider);
    const discovery = await adapter.discoverAccounts({
      credentials: {
        accessToken: userCredentials.accessToken,
        scopes: userCredentials.scopes,
      },
      requestedScopes: userCredentials.scopes,
      userId: user.id,
      organizationId: tenantContext.organizationId,
    });

    const sessionCredentials = {
      primary: discovery.primaryCredentials,
      accountMap: discovery.accountCredentialsMap || {},
    };

    const session = await SocialConnectionSessionModel.create({
      organizationId: tenantContext.organizationId,
      userId: user.id,
      provider: adapter.provider,
      encryptedTempCredentials: encryptionService.encrypt(JSON.stringify(sessionCredentials)),
      discoveredAccounts: discovery.accounts,
      requestedWorkspaceIds: tenantContext.workspaceId ? [tenantContext.workspaceId] : [],
      status: 'pending',
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    });

    return {
      sessionId: session._id.toString(),
      provider: adapter.provider,
      discoveredAccounts: discovery.accounts,
      requestedWorkspaceIds: session.requestedWorkspaceIds,
    };
  }

  private sanitizeAccount(doc: any) {
    return {
      id: doc._id.toString(),
      _id: doc._id.toString(),
      organizationId: doc.organizationId,
      provider: doc.provider,
      providerAccountId: doc.providerAccountId,
      providerAccountType: doc.providerAccountType,
      username: doc.username,
      displayName: doc.displayName,
      profilePictureUrl: doc.profilePictureUrl,
      profileUrl: doc.profileUrl,
      metadata: doc.metadata,
      capabilities: doc.capabilities,
      status: doc.status,
      connectedAt: doc.connectedAt,
      lastSyncedAt: doc.lastSyncedAt,
    };
  }
}

export const socialAccountService = new SocialAccountService();
