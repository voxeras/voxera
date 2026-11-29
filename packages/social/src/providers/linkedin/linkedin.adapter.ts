import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import type { DiscoveredSocialAccount } from '../../core/account.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError, SocialCredentialExpiredError } from '../../core/errors';
import { categorizeHttpStatus, publishFailure, readJson } from '../../core/provider-http';
import type {
  FetchPostInsightsInput,
  ListRecentCommentsInput,
  PostInsights,
  ProviderInboxComment,
  PublishInput,
  PublishResult,
  SendReplyInput,
  SendReplyResult,
} from '../../core/publishing.types';
import { LinkedInStudioClient } from './linkedin-client';

/** Personal-profile posting: available to every LinkedIn app. */
export const LINKEDIN_MEMBER_SCOPES = ['openid', 'profile', 'email', 'w_member_social'];
/**
 * Company Page posting and analytics: only granted once LinkedIn approves the app for the
 * Community Management API. Requesting them earlier makes LinkedIn reject the whole sign-in.
 */
export const LINKEDIN_ORGANIZATION_SCOPES = ['w_organization_social', 'r_organization_social', 'rw_organization_admin'];

export class LinkedInProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  /** True once LinkedIn has approved Community Management API access (LINKEDIN_ORGANIZATION_ACCESS=true). */
  private organizationAccess(): boolean {
    return this.config?.additionalSettings?.organizationAccess === true;
  }

  defaultScopes(): string[] {
    return this.organizationAccess() ? [...LINKEDIN_MEMBER_SCOPES, ...LINKEDIN_ORGANIZATION_SCOPES] : LINKEDIN_MEMBER_SCOPES;
  }

  constructor(config?: ProviderBaseConfig) {
    super('linkedin', 'LinkedIn', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'linkedin',
      displayName: this.displayName,
      description: 'Connect LinkedIn personal profiles and company organization pages',
      authMethod: 'oauth2',
      supportedAccountTypes: ['linkedin_profile', 'linkedin_organization'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: false,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl: 'https://learn.microsoft.com/en-us/linkedin/',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const clientId = this.config?.clientId || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const scopes = params.scopes?.length ? params.scopes : this.defaultScopes();

    const query = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      state: params.state,
      scope: scopes.join(' '),
    });

    return `https://www.linkedin.com/oauth/v2/authorization?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';

    try {
      const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code: params.code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
        }).toString(),
      });

      const data: any = await response.json();

      if (!response.ok || data.error) {
        throw new SocialOAuthFailedError(
          data.error_description || data.error || 'LinkedIn authorization exchange failed',
          data
        );
      }

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || null,
        expiresIn: data.expires_in || 5184000,
        tokenType: data.token_type || 'bearer',
        scope: data.scope,
        rawResponse: data,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'LinkedIn OAuth network error', error);
    }
  }

  /** Name, vanity URL and logo of a company Page the member administers. Best effort. */
  private async fetchOrganization(accessToken: string, orgId: string): Promise<{ name?: string; vanityName?: string; logoUrl?: string } | null> {
    try {
      const res = await fetch(
        `https://api.linkedin.com/v2/organizations/${encodeURIComponent(orgId)}?projection=(localizedName,vanityName,logoV2(original~:playableStreams))`,
        { headers: { Authorization: `Bearer ${accessToken}`, 'X-Restli-Protocol-Version': '2.0.0' } }
      );
      if (!res.ok) return null;
      const data: any = await res.json();
      const elements = data?.logoV2?.['original~']?.elements;
      const logoUrl = Array.isArray(elements) ? elements[elements.length - 1]?.identifiers?.[0]?.identifier : undefined;
      return { name: data.localizedName, vanityName: data.vanityName, logoUrl };
    } catch {
      return null;
    }
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const accessToken = params.credentials.accessToken;

    try {
      const userRes = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      const userData: any = await userRes.json();

      if (!userRes.ok || !userData.sub) {
        throw new SocialOAuthFailedError('Failed to fetch LinkedIn user profile', userData);
      }

      const accounts: DiscoveredSocialAccount[] = [
        {
          provider: 'linkedin',
          providerAccountId: userData.sub,
          providerAccountType: 'linkedin_profile',
          username: userData.email || userData.name || userData.sub,
          displayName: userData.name || `${userData.given_name || ''} ${userData.family_name || ''}`.trim(),
          profilePictureUrl: userData.picture || null,
          profileUrl: `https://www.linkedin.com/in/${userData.sub}`,
          metadata: {
            sub: userData.sub,
            email: userData.email,
          },
          capabilities: resolveAccountCapabilities(
            'linkedin',
            'linkedin_profile',
            params.requestedScopes
          ),
        },
      ];

      // Company Pages need Community Management API scopes; skip discovery without them.
      if (!this.organizationAccess()) return { accounts, primaryCredentials: params.credentials };

      try {
        const orgRes = await fetch(
          'https://api.linkedin.com/v2/organizationalEntityAcls?q=roleAssignee&state=APPROVED',
          {
            headers: { Authorization: `Bearer ${accessToken}` },
          }
        );
        if (orgRes.ok) {
          const orgData: any = await orgRes.json();
          for (const item of orgData.elements || []) {
            const orgUrn = item.organizationalTarget;
            if (orgUrn) {
              const orgId = orgUrn.split(':').pop();
              const org = await this.fetchOrganization(accessToken, orgId);
              accounts.push({
                provider: 'linkedin',
                providerAccountId: orgId,
                providerAccountType: 'linkedin_organization',
                username: org?.vanityName || orgId,
                displayName: org?.name || `LinkedIn Page ${orgId}`,
                profilePictureUrl: org?.logoUrl || null,
                profileUrl: `https://www.linkedin.com/company/${org?.vanityName || orgId}`,
                metadata: { urn: orgUrn, role: item.role },
                capabilities: resolveAccountCapabilities(
                  'linkedin',
                  'linkedin_organization',
                  params.requestedScopes
                ),
              });
            }
          }
        }
      } catch {
        // Soft-fail org discovery if personal scopes only
      }

      return {
        accounts,
        primaryCredentials: params.credentials,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'LinkedIn discovery failed', error);
    }
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (!credentials.refreshToken) {
      throw new SocialCredentialExpiredError('LinkedIn token refresh requires a refresh token');
    }

    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';

    try {
      const response = await fetch('https://www.linkedin.com/oauth/v2/accessToken', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: credentials.refreshToken,
          client_id: clientId,
          client_secret: clientSecret,
        }).toString(),
      });

      const data: any = await response.json();

      if (!response.ok || data.error) {
        throw new SocialCredentialExpiredError(
          data.error_description || 'LinkedIn token refresh failed',
          data
        );
      }

      const expiresIn = data.expires_in || 5184000;
      return {
        ...credentials,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || credentials.refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        refreshAfter: new Date(Date.now() + (expiresIn - 7 * 86400) * 1000),
      };
    } catch (error: any) {
      throw new SocialCredentialExpiredError(error.message || 'LinkedIn token refresh failed');
    }
  }

  async validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const res = await fetch('https://api.linkedin.com/v2/userinfo', {
        headers: { Authorization: `Bearer ${credentials.accessToken}` },
      });
      return { isValid: res.ok, error: res.ok ? undefined : 'LinkedIn access token is invalid' };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const authorUrn = input.account.providerAccountType.includes('organization')
      ? `urn:li:organization:${input.account.providerAccountId}`
      : `urn:li:person:${input.account.providerAccountId}`;

    const body = {
      author: authorUrn,
      lifecycleState: 'PUBLISHED',
      specificContent: {
        'com.linkedin.ugc.ShareContent': {
          shareCommentary: { text: input.content.text },
          shareMediaCategory: input.media?.[0]?.url ? 'ARTICLE' : 'NONE',
          ...(input.content.linkUrl
            ? {
                media: [
                  {
                    status: 'READY',
                    originalUrl: input.content.linkUrl,
                  },
                ],
              }
            : {}),
        },
      },
      visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
    };

    try {
      const res = await fetch('https://api.linkedin.com/v2/ugcPosts', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.credentials.accessToken}`,
          'Content-Type': 'application/json',
          'X-Restli-Protocol-Version': '2.0.0',
        },
        body: JSON.stringify(body),
      });
      const data = await readJson(res);
      if (!res.ok) {
        return publishFailure(
          'LINKEDIN_PUBLISH_FAILED',
          data.message || data.error || 'LinkedIn publish failed',
          categorizeHttpStatus(res.status),
          data
        );
      }
      const id = data.id || data.urn;
      return {
        success: true,
        providerPublicationId: id,
        providerPublicationUrl: `https://www.linkedin.com/feed/update/${id}`,
        executionPlan: [{ step: 'create_ugc_post', status: 'completed', providerStepId: id }],
      };
    } catch (error: any) {
      return publishFailure('LINKEDIN_PUBLISH_FAILED', error.message, 'transient', error);
    }
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const actorUrn = input.account.providerAccountType.includes('organization')
      ? `urn:li:organization:${input.account.providerAccountId}`
      : `urn:li:person:${input.account.providerAccountId}`;
    const client = new LinkedInStudioClient(input.credentials.accessToken);
    const result = await client.reply(input.providerConversationId, actorUrn, input.text);
    return { providerMessageId: String(result.id || result.commentUrn || input.providerConversationId) };
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const client = new LinkedInStudioClient(input.credentials.accessToken);
    const data = await client.postActions(input.providerPublicationId);
    const likes = Number(data.likesSummary?.totalLikes || data.likesSummary?.aggregatedTotalLikes || 0);
    const comments = Number(data.commentsSummary?.aggregatedTotalComments || data.commentsSummary?.totalFirstLevelComments || 0);
    return {
      provider: 'linkedin',
      providerPublicationId: input.providerPublicationId,
      fetchedAt: new Date().toISOString(),
      likes,
      comments,
      engagements: likes + comments,
      raw: { likes, comments },
    };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const actorUrn = input.account.providerAccountType.includes('organization')
      ? `urn:li:organization:${input.account.providerAccountId}`
      : `urn:li:person:${input.account.providerAccountId}`;
    const client = new LinkedInStudioClient(input.credentials.accessToken);
    const posts = await client.listPosts(actorUrn);
    const comments: ProviderInboxComment[] = [];
    for (const post of posts.slice(0, 10)) {
      try {
        const rows = await client.listComments(post.id);
        for (const row of rows) {
          if (!row.id || !row.text) continue;
          comments.push({
            provider: 'linkedin',
            providerAccountId: input.account.providerAccountId,
            providerConversationId: `comment:${row.id}`,
            providerMessageId: row.id,
            customer: { id: row.author || 'unknown', name: row.author || 'LinkedIn member', handle: row.author || 'linkedin' },
            text: row.text,
            sentAt: row.createdAt ? new Date(row.createdAt) : new Date(),
            metadata: { kind: 'comment', postId: post.id },
          });
        }
      } catch {
        continue;
      }
    }
    return comments;
  }
}
