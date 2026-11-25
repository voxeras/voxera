import { YouTubeClient, YouTubeRequestError, type VideoUpdateInput } from '@voxera/social';
import { AnalyticsMetricModel } from '../../database/models/analytics-metric.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { NotFoundError } from '../../common/errors/not-found-error';
import { hasScope, loadStudioSession } from '../social/studio-session';
import { YoutubeApiError } from './youtube-api-error';

const CACHE_MS = 6 * 60 * 60 * 1000;
const OVERVIEW_METRICS =
  'views,estimatedMinutesWatched,averageViewDuration,likes,comments,shares,subscribersGained,subscribersLost';
const MONETARY_METRICS = 'estimatedRevenue,estimatedAdRevenue';

function decodeBase64(data: string): Buffer {
  const payload = data.includes(',') ? data.split(',').pop() || '' : data;
  return Buffer.from(payload, 'base64');
}

function dayRange(startDate?: string, endDate?: string): { startDate: string; endDate: string } {
  const end = endDate || new Date().toISOString().slice(0, 10);
  const start =
    startDate || new Date(Date.now() - 28 * 86400000).toISOString().slice(0, 10);
  return { startDate: start, endDate: end };
}

export class YoutubeService {
  private async session(organizationId: string, accountId: string) {
    const { account, credentials } = await loadStudioSession({
      organizationId,
      accountId,
      provider: 'youtube',
      missingMessage: 'YouTube credentials are missing. Reconnect the channel.',
    });
    return {
      account,
      credentials,
      client: new YouTubeClient(credentials.accessToken),
      channelId: account.providerAccountId,
    };
  }

  private async run<T>(work: () => Promise<T>): Promise<T> {
    try {
      return await work();
    } catch (error) {
      if (error instanceof YouTubeRequestError) {
        const status = error.status >= 400 && error.status < 500 ? error.status : 502;
        throw new YoutubeApiError(error.message, status, error.details);
      }
      throw error;
    }
  }

  async capabilities(organizationId: string, accountId: string) {
    const { credentials, account } = await this.session(organizationId, accountId);
    return {
      accountId,
      channelId: account.providerAccountId,
      displayName: account.displayName,
      monetary: hasScope(credentials, 'yt-analytics-monetary.readonly'),
      memberships: hasScope(credentials, 'youtube.channel-memberships.creator'),
      scopes: credentials.scopes || [],
    };
  }

  async listVideos(organizationId: string, accountId: string, query: { pageToken?: string; privacy?: string }) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listVideos(query));
  }

  async getVideo(organizationId: string, accountId: string, videoId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.getVideo(videoId));
  }

  async updateVideo(organizationId: string, accountId: string, videoId: string, patch: VideoUpdateInput) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.updateVideo(videoId, patch));
  }

  async deleteVideo(organizationId: string, accountId: string, videoId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteVideo(videoId));
    return { deleted: true };
  }

  async setThumbnail(
    organizationId: string,
    accountId: string,
    videoId: string,
    body: { dataBase64: string; mimeType?: string }
  ) {
    const { client } = await this.session(organizationId, accountId);
    const bytes = decodeBase64(body.dataBase64);
    return this.run(() => client.setThumbnail(videoId, bytes, body.mimeType || 'image/jpeg'));
  }

  async listCategories(organizationId: string, accountId: string, regionCode?: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listCategories(regionCode || 'US'));
  }

  async listLanguages(organizationId: string, accountId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listLanguages());
  }

  async listPlaylists(organizationId: string, accountId: string, pageToken?: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listPlaylists(pageToken));
  }

  async createPlaylist(
    organizationId: string,
    accountId: string,
    body: { title: string; description?: string; privacyStatus?: string }
  ) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.createPlaylist(body));
  }

  async updatePlaylist(
    organizationId: string,
    accountId: string,
    playlistId: string,
    body: { title?: string; description?: string; privacyStatus?: string }
  ) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.updatePlaylist(playlistId, body));
  }

  async deletePlaylist(organizationId: string, accountId: string, playlistId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deletePlaylist(playlistId));
    return { deleted: true };
  }

  async listPlaylistItems(organizationId: string, accountId: string, playlistId: string, pageToken?: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listPlaylistItems(playlistId, pageToken));
  }

  async insertPlaylistItem(
    organizationId: string,
    accountId: string,
    playlistId: string,
    body: { videoId: string; position?: number }
  ) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.insertPlaylistItem(playlistId, body.videoId, body.position));
  }

  async movePlaylistItem(
    organizationId: string,
    accountId: string,
    itemId: string,
    body: { playlistId: string; videoId: string; position: number }
  ) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.movePlaylistItem(itemId, body.playlistId, body.videoId, body.position));
  }

  async deletePlaylistItem(organizationId: string, accountId: string, itemId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deletePlaylistItem(itemId));
    return { deleted: true };
  }

  async listComments(
    organizationId: string,
    accountId: string,
    query: { videoId?: string; moderationStatus?: string; pageToken?: string }
  ) {
    const { client, channelId } = await this.session(organizationId, accountId);
    return this.run(() =>
      client.listCommentThreads({
        channelId,
        videoId: query.videoId,
        moderationStatus: query.moderationStatus,
        pageToken: query.pageToken,
      })
    );
  }

  async moderateComment(organizationId: string, accountId: string, commentId: string, moderationStatus: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.moderateComment(commentId, moderationStatus));
    return { updated: true };
  }

  async updateComment(organizationId: string, accountId: string, commentId: string, text: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.updateComment(commentId, text));
  }

  async deleteComment(organizationId: string, accountId: string, commentId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteComment(commentId));
    return { deleted: true };
  }

  async replyToComment(organizationId: string, accountId: string, commentId: string, text: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.replyToComment(commentId, text));
  }

  async analytics(
    organizationId: string,
    workspaceId: string,
    accountId: string,
    query: { report?: string; startDate?: string; endDate?: string; videoId?: string; refresh?: string }
  ) {
    const { client, credentials, channelId } = await this.session(organizationId, accountId);
    const range = dayRange(query.startDate, query.endDate);
    const report = query.report || 'overview';
    const monetary = hasScope(credentials, 'yt-analytics-monetary.readonly');
    const cacheKey = `${report}:${range.startDate}:${range.endDate}:${query.videoId || ''}:${monetary ? 'm' : 'n'}`;

    if (query.refresh !== '1') {
      const cached = await AnalyticsMetricModel.findOne({
        organizationId,
        socialProviderAccountId: accountId,
        metric: 'youtube_report',
        entityId: cacheKey,
        deletedAt: null,
      }).sort({ collectedAt: -1 });
      const collectedAt = cached?.collectedAt ? new Date(cached.collectedAt).getTime() : 0;
      if (cached && Date.now() - collectedAt < CACHE_MS) {
        return { ...(cached as any).payload, cached: true };
      }
    }

    const payload = await this.run(() =>
      this.buildReport(client, channelId, report, range, query.videoId, monetary)
    );
    await AnalyticsMetricModel.findOneAndUpdate(
      {
        organizationId,
        workspaceId: workspaceId || organizationId,
        socialProviderAccountId: accountId,
        metric: 'youtube_report',
        entityId: cacheKey,
      },
      {
        $set: {
          provider: 'youtube',
          entityType: 'account',
          value: Array.isArray((payload as any).rows) ? (payload as any).rows.length : 1,
          measuredAt: new Date(),
          collectedAt: new Date(),
          payload,
          deletedAt: null,
        },
      },
      { upsert: true }
    );
    return { ...payload, cached: false };
  }

  private async buildReport(
    client: YouTubeClient,
    channelId: string,
    report: string,
    range: { startDate: string; endDate: string },
    videoId: string | undefined,
    monetary: boolean
  ) {
    const base = { channelId, ...range };
    if (report === 'overview') {
      const metrics = monetary ? `${OVERVIEW_METRICS},${MONETARY_METRICS}` : OVERVIEW_METRICS;
      const result = await client.queryAnalytics({ ...base, metrics });
      return { report, ...range, monetary, summary: result.rows[0] || {}, rows: result.rows };
    }
    if (report === 'timeseries') {
      const result = await client.queryAnalytics({
        ...base,
        metrics: 'views,estimatedMinutesWatched,averageViewDuration,subscribersGained,subscribersLost',
        dimensions: 'day',
        sort: 'day',
      });
      return { report, ...range, rows: result.rows };
    }
    if (report === 'videos') {
      const result = await client.queryAnalytics({
        ...base,
        metrics: 'views,estimatedMinutesWatched,averageViewDuration,likes,comments,shares',
        dimensions: 'video',
        sort: '-views',
        maxResults: 25,
      });
      return { report, ...range, rows: result.rows };
    }
    if (report === 'country') {
      const result = await client.queryAnalytics({
        ...base,
        metrics: 'views,estimatedMinutesWatched',
        dimensions: 'country',
        sort: '-views',
        maxResults: 25,
      });
      return { report, ...range, rows: result.rows };
    }
    if (report === 'traffic') {
      const result = await client.queryAnalytics({
        ...base,
        metrics: 'views,estimatedMinutesWatched',
        dimensions: 'insightTrafficSourceType',
        sort: '-views',
      });
      return { report, ...range, rows: result.rows };
    }
    if (report === 'device') {
      const result = await client.queryAnalytics({
        ...base,
        metrics: 'views,estimatedMinutesWatched',
        dimensions: 'deviceType',
        sort: '-views',
      });
      return { report, ...range, rows: result.rows };
    }
    if (report === 'demographics') {
      const result = await client.queryAnalytics({
        ...base,
        metrics: 'viewerPercentage',
        dimensions: 'ageGroup,gender',
      });
      return { report, ...range, rows: result.rows };
    }
    if (report === 'retention') {
      if (!videoId) throw new BadRequestError('A video id is required for audience retention');
      const result = await client.queryAnalytics({
        ...base,
        metrics: 'audienceWatchRatio,relativeRetentionPerformance',
        dimensions: 'elapsedVideoTimeRatio',
        filters: `video==${videoId}`,
      });
      return { report, ...range, videoId, rows: result.rows };
    }
    throw new BadRequestError(`Unknown analytics report "${report}"`);
  }

  async listCaptions(organizationId: string, accountId: string, videoId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listCaptions(videoId));
  }

  async insertCaption(
    organizationId: string,
    accountId: string,
    videoId: string,
    body: { language: string; name: string; dataBase64: string; mimeType?: string }
  ) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() =>
      client.insertCaption({
        videoId,
        language: body.language,
        name: body.name,
        bytes: decodeBase64(body.dataBase64),
        mimeType: body.mimeType,
      })
    );
  }

  async updateCaption(
    organizationId: string,
    accountId: string,
    captionId: string,
    body: { dataBase64: string; mimeType?: string }
  ) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.updateCaption(captionId, decodeBase64(body.dataBase64), body.mimeType));
  }

  async downloadCaption(organizationId: string, accountId: string, captionId: string, format?: string) {
    const { client } = await this.session(organizationId, accountId);
    const content = await this.run(() => client.downloadCaption(captionId, format || 'srt'));
    return { content, format: format || 'srt' };
  }

  async deleteCaption(organizationId: string, accountId: string, captionId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteCaption(captionId));
    return { deleted: true };
  }

  async getChannel(organizationId: string, accountId: string) {
    const { client } = await this.session(organizationId, accountId);
    const channel = await this.run(() => client.getMineChannel());
    if (!channel) throw new NotFoundError('YouTube channel not found');
    return {
      id: channel.id,
      title: channel.snippet?.title,
      description: channel.snippet?.description,
      customUrl: channel.snippet?.customUrl,
      thumbnails: channel.snippet?.thumbnails,
      statistics: channel.statistics,
      branding: channel.brandingSettings?.channel || {},
      image: channel.brandingSettings?.image || {},
      uploadsPlaylistId: channel.contentDetails?.relatedPlaylists?.uploads || null,
    };
  }

  async updateChannel(organizationId: string, accountId: string, branding: Record<string, unknown>) {
    const { client, channelId } = await this.session(organizationId, accountId);
    return this.run(() => client.updateBranding(channelId, branding));
  }

  async uploadBanner(organizationId: string, accountId: string, body: { dataBase64: string; mimeType?: string }) {
    const { client, channelId } = await this.session(organizationId, accountId);
    return this.run(async () => {
      const url = await client.uploadBanner(decodeBase64(body.dataBase64), body.mimeType || 'image/jpeg');
      await client.setBanner(channelId, url);
      return { url };
    });
  }

  async setWatermark(organizationId: string, accountId: string, body: { dataBase64: string; mimeType?: string }) {
    const { client, channelId } = await this.session(organizationId, accountId);
    await this.run(() => client.setWatermark(channelId, decodeBase64(body.dataBase64), body.mimeType || 'image/png'));
    return { updated: true };
  }

  async unsetWatermark(organizationId: string, accountId: string) {
    const { client, channelId } = await this.session(organizationId, accountId);
    await this.run(() => client.unsetWatermark(channelId));
    return { updated: true };
  }

  async listSections(organizationId: string, accountId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listSections());
  }

  async insertSection(organizationId: string, accountId: string, body: any) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.insertSection(body));
  }

  async updateSection(organizationId: string, accountId: string, sectionId: string, body: any) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.updateSection(sectionId, body));
  }

  async deleteSection(organizationId: string, accountId: string, sectionId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteSection(sectionId));
    return { deleted: true };
  }

  async listBroadcasts(organizationId: string, accountId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listBroadcasts());
  }

  async createBroadcast(
    organizationId: string,
    accountId: string,
    body: { title: string; description?: string; scheduledStartTime: string; privacyStatus?: string }
  ) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(async () => {
      const broadcast = await client.insertBroadcast(body);
      const stream = await client.insertStream(body.title);
      const bound = await client.bindBroadcast(broadcast.id, stream.id);
      return {
        broadcast: bound,
        ingestionAddress: stream.cdn?.ingestionInfo?.ingestionAddress || null,
        streamName: stream.cdn?.ingestionInfo?.streamName || null,
        streamId: stream.id,
        liveChatId: bound.snippet?.liveChatId || broadcast.snippet?.liveChatId || null,
      };
    });
  }

  async transitionBroadcast(organizationId: string, accountId: string, broadcastId: string, broadcastStatus: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.transitionBroadcast(broadcastId, broadcastStatus));
  }

  async deleteBroadcast(organizationId: string, accountId: string, broadcastId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteBroadcast(broadcastId));
    return { deleted: true };
  }

  async listChat(organizationId: string, accountId: string, liveChatId: string, pageToken?: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listChatMessages(liveChatId, pageToken));
  }

  async sendChat(organizationId: string, accountId: string, liveChatId: string, text: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.insertChatMessage(liveChatId, text));
  }

  async deleteChatMessage(organizationId: string, accountId: string, messageId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteChatMessage(messageId));
    return { deleted: true };
  }

  async listBans(organizationId: string, accountId: string, liveChatId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listBans(liveChatId));
  }

  async banUser(organizationId: string, accountId: string, liveChatId: string, channelId: string, type?: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.insertBan(liveChatId, channelId, type === 'temporary' ? 'temporary' : 'permanent'));
  }

  async deleteBan(organizationId: string, accountId: string, banId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteBan(banId));
    return { deleted: true };
  }

  async listModerators(organizationId: string, accountId: string, liveChatId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listModerators(liveChatId));
  }

  async addModerator(organizationId: string, accountId: string, liveChatId: string, channelId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.insertModerator(liveChatId, channelId));
  }

  async deleteModerator(organizationId: string, accountId: string, moderatorId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteModerator(moderatorId));
    return { deleted: true };
  }

  async listSuperChats(organizationId: string, accountId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listSuperChats());
  }

  async listSubscriptions(organizationId: string, accountId: string, pageToken?: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listSubscriptions(pageToken));
  }

  async subscribe(organizationId: string, accountId: string, channelId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.insertSubscription(channelId));
  }

  async unsubscribe(organizationId: string, accountId: string, subscriptionId: string) {
    const { client } = await this.session(organizationId, accountId);
    await this.run(() => client.deleteSubscription(subscriptionId));
    return { deleted: true };
  }

  async listActivities(organizationId: string, accountId: string) {
    const { client } = await this.session(organizationId, accountId);
    return this.run(() => client.listActivities());
  }

  async reporting(organizationId: string, accountId: string) {
    const { client } = await this.session(organizationId, accountId);
    const [reportTypes, jobs] = await this.run(() => Promise.all([client.listReportTypes(), client.listReportingJobs()]));
    return { reportTypes, jobs };
  }

  async createReportingJob(organizationId: string, accountId: string, reportTypeId: string, name?: string) {
    const { client, account } = await this.session(organizationId, accountId);
    const job = await this.run(() => client.createReportingJob(reportTypeId, name || reportTypeId));
    const metadata = { ...(account.metadata || {}) };
    const current = (metadata.youtubeReporting || { jobs: [] }) as { jobs: any[] };
    current.jobs = [...(current.jobs || []), { id: job.id, reportTypeId, name: job.name }];
    metadata.youtubeReporting = current;
    account.metadata = metadata;
    account.markModified('metadata');
    await account.save();
    return job;
  }

  async syncReportingForAccount(accountId: string, organizationId: string) {
    const { client, account } = await this.session(organizationId, accountId);
    return this.run(async () => {
    const jobs = await client.listReportingJobs();
    const metadata = { ...(account.metadata || {}) } as any;
    const downloaded: string[] = metadata.youtubeReporting?.downloaded || [];
    const stored: Array<{ jobId: string; reportId: string; rows: number }> = [];

    for (const job of jobs) {
      const reports = await client.listJobReports(job.id);
      for (const report of reports) {
        if (!report.id || downloaded.includes(report.id) || !report.downloadUrl) continue;
        const csv = await client.downloadReport(report.downloadUrl);
        const rows = csv.split('\n').filter((line) => line.trim()).length;
        await AnalyticsMetricModel.findOneAndUpdate(
          {
            organizationId,
            workspaceId: organizationId,
            socialProviderAccountId: accountId,
            metric: 'youtube_bulk_report',
            entityId: `${job.id}:${report.id}`,
          },
          {
            $set: {
              provider: 'youtube',
              entityType: 'account',
              value: Math.max(rows - 1, 0),
              measuredAt: report.createTime ? new Date(report.createTime) : new Date(),
              collectedAt: new Date(),
              payload: { jobId: job.id, reportId: report.id, createTime: report.createTime, csv },
              deletedAt: null,
            },
          },
          { upsert: true }
        );
        downloaded.push(report.id);
        stored.push({ jobId: job.id, reportId: report.id, rows: Math.max(rows - 1, 0) });
      }
    }

    metadata.youtubeReporting = { ...(metadata.youtubeReporting || {}), jobs, downloaded };
    account.metadata = metadata;
    account.markModified('metadata');
    await account.save();
    return { stored };
    });
  }

  async syncAllReportingJobs() {
    const accounts = await SocialProviderAccountModel.find({
      provider: 'youtube',
      status: 'active',
      deletedAt: null,
    });
    const results = [];
    for (const account of accounts) {
      try {
        const stored = await this.syncReportingForAccount(account._id.toString(), account.organizationId);
        results.push({ accountId: account._id.toString(), ...stored });
      } catch (error: any) {
        results.push({ accountId: account._id.toString(), error: error.message });
      }
    }
    return results;
  }

  async memberships(organizationId: string, accountId: string) {
    const { client, credentials } = await this.session(organizationId, accountId);
    if (!hasScope(credentials, 'youtube.channel-memberships.creator')) {
      return { enabled: false, levels: [], members: [] };
    }
    const [levels, members] = await this.run(() => Promise.all([client.listMembershipLevels(), client.listMembers()]));
    return { enabled: true, levels, members };
  }
}

export const youtubeService = new YoutubeService();
