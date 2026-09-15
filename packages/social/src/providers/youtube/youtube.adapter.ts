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

export class YouTubeProviderAdapter extends BaseSocialProviderAdapter<ProviderBaseConfig> {
  constructor(config?: ProviderBaseConfig) {
    super('youtube', 'YouTube', config);
  }

  getInfo(): ProviderInfo {
    return {
      provider: 'youtube',
      displayName: this.displayName,
      description: 'Connect YouTube channels for video publishing, Shorts, and analytics',
      authMethod: 'oauth2',
      supportedAccountTypes: ['youtube_channel'],
      features: {
        publishing: true,
        analytics: true,
        webhooks: true,
        tokenRefresh: true,
        accountDiscovery: true,
      },
      documentationUrl: 'https://developers.google.com/youtube/v3',
    };
  }

  async getAuthorizationUrl(params: OAuthAuthorizationParams): Promise<string> {
    const clientId = this.config?.clientId || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';
    const defaultScopes = [
      'https://www.googleapis.com/auth/youtube.readonly',
      'https://www.googleapis.com/auth/youtube.upload',
      'https://www.googleapis.com/auth/youtube.force-ssl',
      'https://www.googleapis.com/auth/yt-analytics.readonly',
    ];
    const scopes = params.scopes?.length ? params.scopes : defaultScopes;

    const query = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      response_type: 'code',
      scope: scopes.join(' '),
      access_type: 'offline',
      prompt: 'consent',
      state: params.state,
    });

    return `https://accounts.google.com/o/oauth2/v2/auth?${query.toString()}`;
  }

  async exchangeAuthorizationCode(params: OAuthCallbackParams): Promise<OAuthTokens> {
    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';
    const redirectUri = params.redirectUri || this.config?.redirectUri || '';

    try {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code: params.code,
          client_id: clientId,
          client_secret: clientSecret,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialOAuthFailedError(
          data.error_description || data.error || 'YouTube authorization exchange failed',
          data
        );
      }

      return {
        accessToken: data.access_token,
        refreshToken: data.refresh_token || null,
        expiresIn: data.expires_in || 3600,
        tokenType: data.token_type || 'Bearer',
        scope: data.scope,
        idToken: data.id_token,
        rawResponse: data,
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'YouTube OAuth network error', error);
    }
  }

  async discoverAccounts(params: DiscoverAccountsParams): Promise<DiscoveryResult> {
    const accessToken = params.credentials.accessToken;

    try {
      const res = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=snippet,contentDetails,statistics&mine=true',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
        }
      );

      const data: any = await res.json();

      if (!res.ok) {
        throw new SocialOAuthFailedError('Failed to discover YouTube channels', data);
      }

      const items = data.items || [];
      if (items.length === 0) {
        throw new SocialOAuthFailedError(
          'No YouTube channel was found on this Google account. Please create a channel at https://www.youtube.com/create_channel and try connecting again.',
          data
        );
      }

      const accounts: DiscoveredSocialAccount[] = items.map((item: any) => {
        const snippet = item.snippet || {};
        const thumbnail =
          snippet.thumbnails?.default?.url || snippet.thumbnails?.high?.url || null;

        return {
          provider: 'youtube',
          providerAccountId: item.id,
          providerAccountType: 'youtube_channel',
          username: snippet.customUrl || item.id,
          displayName: snippet.title || 'YouTube Channel',
          profilePictureUrl: thumbnail,
          profileUrl: snippet.customUrl
            ? `https://youtube.com/${snippet.customUrl}`
            : `https://youtube.com/channel/${item.id}`,
          metadata: {
            description: snippet.description,
            publishedAt: snippet.publishedAt,
            statistics: item.statistics,
          },
          capabilities: resolveAccountCapabilities(
            'youtube',
            'youtube_channel',
            params.requestedScopes?.length
              ? params.requestedScopes
              : [
                  'https://www.googleapis.com/auth/youtube.readonly',
                  'https://www.googleapis.com/auth/youtube.upload',
                  'https://www.googleapis.com/auth/youtube.force-ssl',
                  'https://www.googleapis.com/auth/yt-analytics.readonly',
                ]
          ),
        };
      });

      return {
        accounts,
        primaryCredentials: {
          ...params.credentials,
          scopes:
            params.requestedScopes?.length || params.credentials.scopes?.length
              ? params.requestedScopes || params.credentials.scopes
              : [
                  'https://www.googleapis.com/auth/youtube.readonly',
                  'https://www.googleapis.com/auth/youtube.upload',
                  'https://www.googleapis.com/auth/youtube.force-ssl',
                  'https://www.googleapis.com/auth/yt-analytics.readonly',
                ],
        },
      };
    } catch (error: any) {
      if (error instanceof SocialOAuthFailedError) throw error;
      throw new SocialOAuthFailedError(error.message || 'YouTube discovery failed', error);
    }
  }

  async refreshCredentials(credentials: RawCredentials): Promise<RawCredentials> {
    if (!credentials.refreshToken) {
      throw new SocialCredentialExpiredError('YouTube token refresh requires a refresh token');
    }

    const clientId = this.config?.clientId || '';
    const clientSecret = this.config?.clientSecret || '';

    try {
      const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          client_id: clientId,
          client_secret: clientSecret,
          refresh_token: credentials.refreshToken,
          grant_type: 'refresh_token',
        }).toString(),
      });

      const data: any = await res.json();

      if (!res.ok || data.error) {
        throw new SocialCredentialExpiredError(
          data.error_description || 'YouTube token refresh failed',
          data
        );
      }

      const expiresIn = data.expires_in || 3600;
      return {
        ...credentials,
        accessToken: data.access_token,
        refreshToken: data.refresh_token || credentials.refreshToken,
        expiresAt: new Date(Date.now() + expiresIn * 1000),
        refreshAfter: new Date(Date.now() + (expiresIn - 300) * 1000),
      };
    } catch (error: any) {
      throw new SocialCredentialExpiredError(error.message || 'YouTube token refresh failed');
    }
  }

  async validateCredentials(
    credentials: RawCredentials
  ): Promise<{ isValid: boolean; error?: string }> {
    try {
      const res = await fetch(
        'https://www.googleapis.com/youtube/v3/channels?part=id&mine=true',
        {
          headers: { Authorization: `Bearer ${credentials.accessToken}` },
        }
      );
      return { isValid: res.ok, error: res.ok ? undefined : 'YouTube credentials invalid' };
    } catch (error: any) {
      return { isValid: false, error: error.message };
    }
  }

  async publish(input: PublishInput): Promise<PublishResult> {
    const video = input.media?.find((item) => item.mediaType === 'video') || input.media?.[0];
    if (!video?.url) {
      return publishFailure(
        'YOUTUBE_MEDIA_REQUIRED',
        'YouTube publishing requires a video URL',
        'validation'
      );
    }

    try {
      const mediaRes = await fetch(video.url);
      if (!mediaRes.ok) {
        return publishFailure('YOUTUBE_MEDIA_FETCH_FAILED', 'Could not fetch video bytes', 'media');
      }
      const bytes = Buffer.from(await mediaRes.arrayBuffer());
      const snippet = {
        title:
          (input.providerOptions.title as string) ||
          input.content.text.slice(0, 100) ||
          'Untitled',
        description: input.content.text,
        tags: input.content.hashtags,
      };
      const init = await fetch(
        'https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${input.credentials.accessToken}`,
            'Content-Type': 'application/json',
            'X-Upload-Content-Length': String(bytes.length),
            'X-Upload-Content-Type': video.mimeType || 'video/mp4',
          },
          body: JSON.stringify({
            snippet,
            status: {
              privacyStatus: (input.providerOptions.privacyStatus as string) || 'private',
            },
          }),
        }
      );

      if (!init.ok) {
        const data = await readJson(init);
        return publishFailure(
          'YOUTUBE_PUBLISH_FAILED',
          data.error?.message || 'YouTube resumable upload init failed',
          categorizeHttpStatus(init.status),
          data
        );
      }

      const location = init.headers.get('location');
      if (!location) {
        return publishFailure('YOUTUBE_PUBLISH_FAILED', 'YouTube did not return an upload URL', 'transient');
      }

      const uploaded = await fetch(location, {
        method: 'PUT',
        headers: { 'Content-Type': video.mimeType || 'video/mp4' },
        body: bytes,
      });
      const data = await readJson(uploaded);
      if (!uploaded.ok || !data.id) {
        return publishFailure(
          'YOUTUBE_PUBLISH_FAILED',
          data.error?.message || 'YouTube video upload failed',
          categorizeHttpStatus(uploaded.status),
          data
        );
      }

      return {
        success: true,
        providerPublicationId: data.id,
        providerPublicationUrl: `https://www.youtube.com/watch?v=${data.id}`,
        executionPlan: [
          { step: 'initiate_resumable_upload', status: 'completed', providerStepId: data.id },
          { step: 'set_video_metadata', status: 'completed', providerStepId: data.id },
        ],
      };
    } catch (error: any) {
      return publishFailure('YOUTUBE_PUBLISH_FAILED', error.message, 'transient', error);
    }
  }

  async fetchPostInsights(input: FetchPostInsightsInput): Promise<PostInsights> {
    const videoId = input.providerPublicationId;
    const raw: Record<string, number> = {};
    const headers = { Authorization: `Bearer ${input.credentials.accessToken}` };

    const videoRes = await fetch(
      `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(videoId)}`,
      { headers }
    );
    const videoData: any = await videoRes.json().catch(() => ({}));
    const stats = videoData.items?.[0]?.statistics || {};
    raw.views = Number(stats.viewCount || 0);
    raw.likes = Number(stats.likeCount || 0);
    raw.comments = Number(stats.commentCount || 0);
    raw.favorites = Number(stats.favoriteCount || 0);

    const channelId = input.account.providerAccountId;
    const endDate = new Date().toISOString().slice(0, 10);
    const startDate = new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10);
    try {
      const analyticsUrl = new URL('https://youtubeanalytics.googleapis.com/v2/reports');
      analyticsUrl.searchParams.set('ids', `channel==${channelId}`);
      analyticsUrl.searchParams.set('startDate', startDate);
      analyticsUrl.searchParams.set('endDate', endDate);
      analyticsUrl.searchParams.set(
        'metrics',
        'views,likes,comments,shares,estimatedMinutesWatched,averageViewDuration'
      );
      analyticsUrl.searchParams.set('dimensions', 'video');
      analyticsUrl.searchParams.set('filters', `video==${videoId}`);
      const analyticsRes = await fetch(analyticsUrl.toString(), { headers });
      const analyticsData: any = await analyticsRes.json().catch(() => ({}));
      const row = analyticsData.rows?.[0] || [];
      const headersList: string[] = analyticsData.columnHeaders?.map((h: any) => h.name) || [];
      headersList.forEach((name, index) => {
        if (name !== 'video') raw[name] = Number(row[index] || 0);
      });
    } catch {
      // Analytics API is optional when only Data API stats are available
    }

    const impressions = raw.views || 0;
    const likes = raw.likes || 0;
    const comments = raw.comments || 0;
    const shares = raw.shares || 0;

    return {
      provider: 'youtube',
      providerPublicationId: videoId,
      fetchedAt: new Date().toISOString(),
      impressions,
      reach: impressions,
      engagements: likes + comments + shares,
      likes,
      comments,
      shares,
      videoViews: impressions,
      raw,
    };
  }

  async listRecentComments(input: ListRecentCommentsInput): Promise<ProviderInboxComment[]> {
    const channelId = input.account.providerAccountId;
    const url = new URL('https://www.googleapis.com/youtube/v3/commentThreads');
    url.searchParams.set('part', 'snippet');
    url.searchParams.set('allThreadsRelatedToChannelId', channelId);
    url.searchParams.set('maxResults', '50');
    url.searchParams.set('order', 'time');

    const res = await fetch(url.toString(), {
      headers: { Authorization: `Bearer ${input.credentials.accessToken}` },
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      return [];
    }

    const comments: ProviderInboxComment[] = [];
    for (const item of data.items || []) {
      const top = item.snippet?.topLevelComment?.snippet || {};
      const commentId = item.snippet?.topLevelComment?.id || item.id;
      const text = top.textOriginal || top.textDisplay;
      if (!commentId || !text) continue;
      comments.push({
        provider: 'youtube',
        providerAccountId: channelId,
        providerConversationId: `comment:${commentId}`,
        providerMessageId: commentId,
        customer: {
          id: top.authorChannelId?.value || top.authorDisplayName || 'unknown',
          name: top.authorDisplayName || 'YouTube viewer',
          handle: top.authorDisplayName || 'youtube',
        },
        text,
        sentAt: top.publishedAt ? new Date(top.publishedAt) : new Date(),
        metadata: {
          kind: 'comment',
          videoId: item.snippet?.videoId,
        },
      });
    }
    return comments;
  }

  async sendReply(input: SendReplyInput): Promise<SendReplyResult> {
    const parentId = input.providerConversationId.startsWith('comment:')
      ? input.providerConversationId.slice('comment:'.length)
      : input.providerConversationId;
    const res = await fetch('https://www.googleapis.com/youtube/v3/comments?part=snippet', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${input.credentials.accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        snippet: {
          parentId,
          textOriginal: input.text,
        },
      }),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || !data.id) {
      throw new Error(data.error?.message || 'YouTube comment reply failed');
    }
    return { providerMessageId: data.id };
  }
}
