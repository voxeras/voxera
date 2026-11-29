import { BaseSocialProviderAdapter } from '../../core/provider.adapter';
import type { ProviderBaseConfig, ProviderInfo } from '../../core/provider.types';
import type { OAuthAuthorizationParams, OAuthCallbackParams, OAuthTokens } from '../../core/oauth.types';
import type { DiscoverAccountsParams, DiscoveryResult } from '../../core/discovery.types';
import type { RawCredentials } from '../../core/credential.types';
import type { DiscoveredSocialAccount } from '../../core/account.types';
import { resolveAccountCapabilities } from '../../core/provider.capabilities';
import { SocialOAuthFailedError, SocialCredentialExpiredError } from '../../core/errors';
import { categorizeHttpStatus, publishFailure, readJson } from '../../core/provider-http';
import { YouTubeClient, YouTubeRequestError } from './youtube-client';
import type {
  FetchPostInsightsInput,
  ListRecentCommentsInput,
  PostInsights,
  ProviderInboxComment,
  PublishInput,
  PublishResult,
  PublishStatusInput,
  PublishStatusResult,
  ReconciliationInput,
  ReconciliationResult,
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
            uploadsPlaylistId: item.contentDetails?.relatedPlaylists?.uploads || null,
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
      const options = input.providerOptions || {};
      const snippet: Record<string, unknown> = {
        title: (options.title as string) || input.content.text.slice(0, 100) || 'Untitled',
        description: (options.description as string) || input.content.text,
        tags: (options.tags as string[]) || input.content.hashtags,
      };
      if (options.categoryId) snippet.categoryId = options.categoryId;
      if (options.defaultLanguage) snippet.defaultLanguage = options.defaultLanguage;
      const privacyStatus = (options.privacyStatus as string) || 'private';
      const status: Record<string, unknown> = { privacyStatus };
      if (typeof options.madeForKids === 'boolean') status.selfDeclaredMadeForKids = options.madeForKids;
      if (typeof options.embeddable === 'boolean') status.embeddable = options.embeddable;
      if (options.license) status.license = options.license;
      if (options.publishAt) {
        status.publishAt = options.publishAt;
        status.privacyStatus = 'private';
      }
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
            status,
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

      const executionPlan: PublishResult['executionPlan'] = [
        { step: 'initiate_resumable_upload', status: 'completed', providerStepId: data.id },
        { step: 'set_video_metadata', status: 'completed', providerStepId: data.id },
      ];
      // Custom thumbnail from the cover frame chosen in Compose. YouTube only allows this on
      // verified channels, so a refusal is recorded but doesn't fail the upload.
      const coverImageUrl = typeof options.coverImageUrl === 'string' ? options.coverImageUrl : '';
      if (coverImageUrl) {
        try {
          const cover = await fetch(coverImageUrl);
          if (!cover.ok) throw new Error(`Couldn't download the cover image (HTTP ${cover.status})`);
          const coverBytes = Buffer.from(await cover.arrayBuffer());
          await new YouTubeClient(input.credentials.accessToken).setThumbnail(data.id, coverBytes, cover.headers.get('content-type') || 'image/jpeg');
          executionPlan.push({ step: 'set_thumbnail', status: 'completed', providerStepId: data.id });
        } catch (thumbError: any) {
          executionPlan.push({ step: 'set_thumbnail', status: 'failed', providerStepId: data.id, error: thumbError.message });
        }
      }
      const playlistId = options.playlistId as string | undefined;
      if (playlistId) {
        try {
          const client = new YouTubeClient(input.credentials.accessToken);
          await client.insertPlaylistItem(playlistId, data.id);
          executionPlan.push({ step: 'add_to_playlist', status: 'completed', providerStepId: playlistId });
        } catch (playlistError: any) {
          executionPlan.push({
            step: 'add_to_playlist',
            status: 'failed',
            providerStepId: playlistId,
            error: playlistError.message,
          });
        }
      }

      return {
        success: true,
        providerPublicationId: data.id,
        providerPublicationUrl: `https://www.youtube.com/watch?v=${data.id}`,
        executionPlan,
      };
    } catch (error: any) {
      return publishFailure('YOUTUBE_PUBLISH_FAILED', error.message, 'transient', error);
    }
  }

  async getPublishStatus(input: PublishStatusInput): Promise<PublishStatusResult> {
    const client = new YouTubeClient(input.credentials.accessToken);
    const watchUrl = `https://www.youtube.com/watch?v=${input.providerPublicationId}`;
    try {
      const video = await client.getVideo(input.providerPublicationId);
      const processing = video.processingStatus;
      if (processing === 'failed') {
        return { status: 'failed', url: watchUrl, error: video.processingFailureReason || 'YouTube processing failed' };
      }
      if (processing && processing !== 'succeeded' && processing !== 'terminated') {
        return { status: 'processing', url: watchUrl };
      }
      return { status: 'published', url: watchUrl };
    } catch (error: any) {
      if (error instanceof YouTubeRequestError && error.status === 404) {
        return { status: 'not_found', error: error.message };
      }
      return { status: 'processing', url: watchUrl, error: error.message };
    }
  }

  async reconcilePublication(input: ReconciliationInput): Promise<ReconciliationResult> {
    if (!input.providerPublicationId) {
      return { reconciled: false, status: 'unresolved', confidence: 'low' };
    }
    const status = await this.getPublishStatus({
      account: input.account,
      credentials: input.credentials,
      providerPublicationId: input.providerPublicationId,
    });
    if (status.status === 'not_found') {
      return { reconciled: true, status: 'not_published', confidence: 'high' };
    }
    if (status.status === 'published' || status.status === 'processing') {
      return {
        reconciled: true,
        status: 'published',
        providerPublicationId: input.providerPublicationId,
        providerPublicationUrl: status.url,
        confidence: 'high',
      };
    }
    return { reconciled: false, status: 'unresolved', confidence: 'low' };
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
    const demographics = await this.readAudienceDemographics(headers, channelId, videoId, startDate, endDate);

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
      age: demographics.age,
      gender: demographics.gender,
      location: demographics.location,
      raw,
    };
  }

  private async readAudienceDemographics(
    headers: Record<string, string>,
    channelId: string,
    videoId: string,
    startDate: string,
    endDate: string
  ): Promise<{
    age?: Array<{ label: string; value: number }>;
    gender?: Array<{ name: string; value: number }>;
    location?: Array<{ label: string; value: number }>;
  }> {
    const report = async (dimensions: string, metrics: string) => {
      const url = new URL('https://youtubeanalytics.googleapis.com/v2/reports');
      url.searchParams.set('ids', `channel==${channelId}`);
      url.searchParams.set('startDate', startDate);
      url.searchParams.set('endDate', endDate);
      url.searchParams.set('metrics', metrics);
      url.searchParams.set('dimensions', dimensions);
      url.searchParams.set('filters', `video==${videoId}`);
      const response = await fetch(url.toString(), { headers });
      const data: any = await response.json().catch(() => ({}));
      const names: string[] = data.columnHeaders?.map((header: any) => header.name) || [];
      const dimIndex = names.indexOf(dimensions.split(',')[0]);
      const metricIndex = names.findIndex((name) => name !== names[dimIndex]);
      if (dimIndex < 0 || metricIndex < 0) return [];
      return (Array.isArray(data.rows) ? data.rows : [])
        .map((row: any[]) => ({ label: String(row[dimIndex] || ''), value: Number(row[metricIndex] || 0) }))
        .filter((row: { label: string; value: number }) => row.label && Number.isFinite(row.value) && row.value > 0);
    };
    try {
      const [age, gender, location] = await Promise.all([
        report('ageGroup', 'viewerPercentage'),
        report('gender', 'viewerPercentage'),
        report('country', 'views'),
      ]);
      return {
        age: age.length ? age : undefined,
        gender: gender.length
          ? gender.map((row: { label: string; value: number }) => ({ name: row.label, value: row.value }))
          : undefined,
        location: location.length ? location : undefined,
      };
    } catch {
      return {};
    }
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
