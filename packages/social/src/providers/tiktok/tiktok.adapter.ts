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
import { TikTokStudioClient } from './tiktok-client';

export class TikTokProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('tiktok', 'TikTok', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'tiktok',
      displayName: this.displayName,
      description: 'Connect TikTok Creator and Business accounts for short video publishing',
      authMethod: 'oauth2',
      supportedAccountTypes: ['tiktok_creator', 'tiktok_business'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: true,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl: 'https://developers.tiktok.com/doc',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const clientKey = this.config?.clientId || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const defaultScopes = [
      'user.info.basic',
      'user.info.profile',
      'video.upload',
      'video.publish',
      'video.list',
      'comment.list',
    ];
    const scopes = params.scopes?.length ? params.scopes : defaultScopes;

    const query = new URLSearchParams({
      client_key: clientKey,
      scope: scopes.join(','),
      response_type: 'code',
      redirect_uri: redirectUri,
      state: params.state,
    });

    return `https://www.tiktok.com/v2/auth/authorize/?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const clientKey = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';

    try {
      const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: clientKey,
          client_secret: clientSecret,
          code: params.code,
          grant_type: 'authorization_code',
          redirect_uri: redirectUri,
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.error || (data.data && data.data.error_code)) {
        throw new SocialOAuthFailedError(
          data.error_description || data.message || 'TikTok authorization code exchange failed',
          data
        );
      }

      const tokenData = data.data || data;

      return {
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token || null,
        expiresIn: tokenData.expires_in || 86400,
        tokenType: tokenData.token_type || 'Bearer',
        scope: tokenData.scope,
        rawResponse: data,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'TikTok OAuth network failure', error);
    }
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const accessToken = params.credentials.accessToken;

    try {
      const res = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id,union_id,avatar_url,display_name,bio_description,is_verified',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const data: any = await res.json();

      if (!res.ok || (data.data && data.data.error_code)) {
        throw new SocialOAuthFailedError('Failed to discover TikTok profile', data);
      }

      const u = data.data?.user || data.data || {};
      const openId = u.open_id || 'tiktok_account';

      const account: DiscoveredSocialAccount = {
        provider: 'tiktok',
        providerAccountId: openId,
        providerAccountType: 'tiktok_creator',
        username: u.display_name || openId,
        displayName: u.display_name || 'TikTok User',
        profilePictureUrl: u.avatar_url || null,
        profileUrl: `https://www.tiktok.com/@${u.display_name || ''}`,
        metadata: {
          openId,
          unionId: u.union_id,
          bio: u.bio_description,
          isVerified: u.is_verified,
        },
        capabilities: resolveAccountCapabilities(
          'tiktok',
          'tiktok_creator',
          params.requestedScopes
        ),
      };

      return {
        accounts: [account],
        primaryCredentials: params.credentials,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'TikTok discovery failed', error);
    }
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (!credentials.refreshToken) {
      throw new SocialCredentialExpiredError('TikTok token refresh requires a refresh token');
    }

    const clientKey = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';

    try {
      const res = await fetch('https://open.tiktokapis.com/v2/oauth/token/', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_key: clientKey,
          client_secret: clientSecret,
          grant_type: 'refresh_token',
          refresh_token: credentials.refreshToken,
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || (data.data && data.data.error_code)) {
        throw new SocialCredentialExpiredError('TikTok token refresh failed', data);
      }

      const tokenData = data.data || data;
      const expiresIn = tokenData.expires_in || 86400;

      return {
        ...credentials,
        accessToken: tokenData.access_token,
        refreshToken: tokenData.refresh_token || credentials.refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        refreshAfter: new Date(Date.now() + (expiresIn - 3600) * 1000),
      };
    } catch (error: any) {
      throw new SocialCredentialExpiredError(error.message || 'TikTok token refresh failed');
    }
  }

  async validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const res = await fetch(
        'https://open.tiktokapis.com/v2/user/info/?fields=open_id',
        {
          headers: { Authorization: `Bearer ${credentials.accessToken}` },
        }
      );
      return { isValid: res.ok, error: res.ok ? undefined : 'TikTok token is invalid' };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  /**
   * Who will post, and what they are allowed to choose. TikTok requires apps to show
   * this on the compose screen and to offer only these privacy levels.
   */
  async queryCreatorInfo(credentials: RawCredentials): Promise<TikTokCreatorInfo> {
    const res = await fetch('https://open.tiktokapis.com/v2/post/publish/creator_info/query/', {
      method: 'POST',
      headers: { Authorization: `Bearer ${credentials.accessToken}`, 'Content-Type': 'application/json; charset=UTF-8' },
    });
    const data = await readJson(res);
    if (!res.ok || (data.error?.code && data.error.code !== 'ok')) {
      throw new Error(data.error?.message || `TikTok creator info failed (${res.status})`);
    }
    const d = data.data || {};
    return {
      avatarUrl: d.creator_avatar_url || null,
      username: d.creator_username || '',
      nickname: d.creator_nickname || d.creator_username || '',
      privacyLevelOptions: Array.isArray(d.privacy_level_options) ? d.privacy_level_options : [],
      commentDisabled: Boolean(d.comment_disabled),
      duetDisabled: Boolean(d.duet_disabled),
      stitchDisabled: Boolean(d.stitch_disabled),
      maxVideoPostDurationSec: typeof d.max_video_post_duration_sec === 'number' ? d.max_video_post_duration_sec : null,
    };
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const video = input.media?.find((item) => item.mediaType === 'video') || input.media?.[0];
    if (!video?.url) {
      return publishFailure('TIKTOK_MEDIA_REQUIRED', 'TikTok publishing requires a video URL', 'validation');
    }

    const options = readTikTokOptions(input.providerOptions);
    // Compose always sends the creator's explicit choice. Posts with no choice (scheduled before
    // the TikTok controls existed, or from RSS, CSV import and advocacy) go out as private,
    // which is how they behaved before and never makes anything public without consent.
    const privacyLevel = options.privacyLevel || 'SELF_ONLY';
    const rawCover = Number((input.providerOptions as { coverTimeMs?: unknown } | undefined)?.coverTimeMs);
    const coverMs = Number.isFinite(rawCover) && rawCover >= 0 ? Math.round(rawCover) : null;
    if (options.brandedContent && privacyLevel === 'SELF_ONLY') {
      return publishFailure('TIKTOK_BRANDED_PRIVATE', 'Branded content can’t be posted as private. Choose another visibility.', 'validation');
    }

    try {
      const res = await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${input.credentials.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          post_info: {
            title: input.content.text.slice(0, 2200),
            privacy_level: privacyLevel,
            disable_comment: options.disableComment,
            disable_duet: options.disableDuet,
            disable_stitch: options.disableStitch,
            brand_content_toggle: options.brandedContent,
            brand_organic_toggle: options.yourBrand,
            ...(coverMs !== null ? { video_cover_timestamp_ms: coverMs } : {}),
          },
          source_info: {
            source: 'PULL_FROM_URL',
            video_url: video.url,
          },
        }),
      });
      const data = await readJson(res);
      if (!res.ok || (data.error?.code && data.error.code !== 'ok')) {
        const code = String(data.error?.code || '');
        const message =
          code === 'unaudited_client_can_only_post_to_private_accounts'
            ? 'Voxera’s TikTok app is still in review, so TikTok only allows private posts for now. Choose “Only me” or try again after approval.'
            : data.error?.message || 'TikTok publish init failed';
        return publishFailure('TIKTOK_PUBLISH_FAILED', message, code ? 'validation' : categorizeHttpStatus(res.status), data);
      }
      const publishId = data.data?.publish_id;
      return {
        success: true,
        providerPublicationId: publishId,
        providerPublicationUrl: `https://www.tiktok.com/@${input.account.username || 'user'}/video/${publishId}`,
        executionPlan: [{ step: 'initiate_direct_post', status: 'completed', providerStepId: publishId }],
      };
    } catch (error: any) {
      return publishFailure('TIKTOK_PUBLISH_FAILED', error.message, 'transient', error);
    }
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const client = new TikTokStudioClient(input.credentials.accessToken);
    const video = await client.videoById(input.providerPublicationId);
    const likes = Number(video.like_count || 0);
    const comments = Number(video.comment_count || 0);
    const views = Number(video.view_count || 0);
    return {
      provider: 'tiktok',
      providerPublicationId: input.providerPublicationId,
      fetchedAt: new Date().toISOString(),
      videoViews: views,
      reach: views,
      likes,
      comments,
      shares: Number(video.share_count || 0),
      engagements: likes + comments,
      raw: { views, likes, comments },
    };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const client = new TikTokStudioClient(input.credentials.accessToken);
    let videos;
    try {
      videos = await client.listVideos();
    } catch {
      return [];
    }
    const comments: ProviderInboxComment[] = [];
    for (const video of videos.items.slice(0, 10)) {
      let rows;
      try {
        rows = await client.listComments(video.id);
      } catch {
        return comments;
      }
      for (const row of rows) {
        if (!row.id || !row.text) continue;
        comments.push({
          provider: 'tiktok',
          providerAccountId: input.account.providerAccountId,
          providerConversationId: `comment:${row.id}`,
          providerMessageId: String(row.id),
          customer: { id: row.author || 'unknown', name: row.author || 'TikTok user', handle: row.author || 'tiktok' },
          text: row.text,
          sentAt: row.createdAt ? new Date(row.createdAt) : new Date(),
          metadata: { kind: 'comment', videoId: video.id },
        });
      }
    }
    return comments;
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const commentId = input.providerConversationId.startsWith('comment:')
      ? input.providerConversationId.slice('comment:'.length)
      : input.providerConversationId;
    const videoId = typeof input.metadata?.videoId === 'string' ? input.metadata.videoId : '';
    if (!videoId) {
      throw new Error('TikTok needs the video id that was stored with this comment.');
    }
    const client = new TikTokStudioClient(input.credentials.accessToken);
    const reply = await client.replyToComment(videoId, commentId, input.text);
    return { providerMessageId: reply.id };
  }
}

export interface TikTokCreatorInfo {
  avatarUrl: string | null;
  username: string;
  nickname: string;
  privacyLevelOptions: string[];
  commentDisabled: boolean;
  duetDisabled: boolean;
  stitchDisabled: boolean;
  maxVideoPostDurationSec: number | null;
}

/** The choices the creator made in Compose. Nothing is defaulted: TikTok forbids a preset visibility. */
export function readTikTokOptions(raw: Record<string, unknown> | undefined) {
  const o = raw || {};
  return {
    privacyLevel: typeof o.privacyLevel === 'string' && o.privacyLevel ? o.privacyLevel : null,
    disableComment: o.disableComment === true,
    disableDuet: o.disableDuet === true,
    disableStitch: o.disableStitch === true,
    yourBrand: o.yourBrand === true,
    brandedContent: o.brandedContent === true,
  };
}
