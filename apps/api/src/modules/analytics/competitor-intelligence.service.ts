import { CompetitorProfileModel } from '@voxera/db/models/competitor-profile.model';
import { CompetitorSnapshotModel } from '@voxera/db/models/competitor-snapshot.model';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { NotFoundError } from '../../common/errors';
import { loadDecryptedCredentials } from '../social/social-credentials.helper';
import { queryDataPartner, dataPartnerNote } from '../../common/services/data-partner.service';
import type { SocialProviderType } from '@voxera/types';

type CompetitorRow = {
  id: string;
  name: string;
  provider: string;
  subscribers: number | null;
  views: number | null;
  videoCount: number | null;
  lastVideoViews: number | null;
  lastVideoTitle: string | null;
  note: string | null;
};

export class CompetitorIntelligenceService {
  public async addCompetitor(
    organizationId: string,
    userId: string,
    data: {
      name: string;
      provider: string;
      externalAccountId: string;
      profileUrl?: string;
      tags?: string[];
    }
  ) {
    const competitor = await CompetitorProfileModel.create({
      organizationId,
      name: data.name,
      provider: data.provider.toLowerCase(),
      externalAccountId: data.externalAccountId,
      profileUrl: data.profileUrl,
      tags: data.tags || [],
      trackingEnabled: true,
      createdBy: userId,
    });

    return competitor;
  }

  public async listCompetitors(organizationId: string) {
    return CompetitorProfileModel.find({ organizationId, deletedAt: null }).sort({ createdAt: -1 });
  }

  public async deleteCompetitor(organizationId: string, competitorId: string) {
    const competitor = await CompetitorProfileModel.findOneAndUpdate(
      { _id: competitorId, organizationId, deletedAt: null },
      { deletedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!competitor) {
      throw new NotFoundError('Competitor profile not found');
    }
    return { success: true };
  }

  public async snapshotAll() {
    const competitors = await CompetitorProfileModel.find({ trackingEnabled: true, deletedAt: null }).limit(100);
    let written = 0;
    for (const competitor of competitors) {
      const row = await this.lookupCompetitor(competitor.organizationId, competitor);
      await CompetitorSnapshotModel.create({
        organizationId: competitor.organizationId,
        competitorId: competitor._id.toString(),
        provider: competitor.provider,
        capturedAt: new Date(),
        subscribers: row.subscribers,
        views: row.views,
        videoCount: row.videoCount,
        lastVideoViews: row.lastVideoViews,
        lastVideoTitle: row.lastVideoTitle,
        note: row.note,
      });
      written += 1;
    }
    return { written };
  }

  public async getSnapshots(organizationId: string, competitorId: string) {
    return CompetitorSnapshotModel.find({ organizationId, competitorId }).sort({ capturedAt: -1 }).limit(30);
  }

  public async getBenchmarks(organizationId: string) {
    const competitors = await this.listCompetitors(organizationId);
    const rows: CompetitorRow[] = [];
    for (const competitor of competitors) {
      rows.push(await this.lookupCompetitor(organizationId, competitor));
    }

    const industry = await queryDataPartner({ kind: 'benchmarks', query: 'industry', providers: [] });
    const counted = rows.filter((row) => row.subscribers != null);
    const averageSubscribers = counted.length
      ? Math.round(counted.reduce((sum, row) => sum + Number(row.subscribers), 0) / counted.length)
      : null;
    return {
      trackedCompetitors: competitors.length,
      countedCompetitors: counted.length,
      averageSubscribers,
      competitors: rows,
      industryBenchmarks: industry.rows,
      industryNote: industry.note,
    };
  }

  private async lookupCompetitor(
    organizationId: string,
    competitor: { _id: { toString(): string }; name: string; provider: string; externalAccountId: string }
  ): Promise<CompetitorRow> {
    const provider = competitor.provider.toLowerCase();
    const base = {
      id: competitor._id.toString(),
      name: competitor.name,
      provider,
      subscribers: null as number | null,
      views: null as number | null,
      videoCount: null as number | null,
      lastVideoViews: null as number | null,
      lastVideoTitle: null as string | null,
      note: null as string | null,
    };

    if (provider === 'youtube') return { ...base, ...(await this.lookupYouTube(organizationId, competitor.externalAccountId)) };
    if (provider === 'bluesky') return { ...base, ...(await this.lookupBluesky(competitor.externalAccountId)) };
    if (provider === 'reddit') return { ...base, ...(await this.lookupReddit(competitor.externalAccountId)) };

    const official = await this.lookupBusinessDiscovery(organizationId, provider, competitor.externalAccountId);
    if (official.subscribers != null || official.note === null) {
      return { ...base, ...official };
    }
    const partner = await queryDataPartner({
      kind: 'competitors',
      query: competitor.externalAccountId,
      providers: [provider],
    });
    const row = partner.rows[0];
    if (row) {
      return {
        ...base,
        subscribers: Number(row.metrics?.subscribers || row.metrics?.followers || 0) || null,
        views: Number(row.metrics?.views || 0) || null,
        videoCount: Number(row.metrics?.videoCount || 0) || null,
        note: null,
      };
    }
    return { ...base, note: partner.note || dataPartnerNote('competitors') };
  }

  private async lookupYouTube(organizationId: string, channelId: string) {
    const token = await this.tokenFor(organizationId, ['youtube']);
    if (!token) {
      return { note: 'Connect a YouTube account to look up public channel counts.' };
    }
    try {
      const response = await fetch(
        `https://www.googleapis.com/youtube/v3/channels?part=statistics,snippet&id=${encodeURIComponent(channelId)}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const data = (await response.json()) as { items?: Array<{ statistics?: Record<string, string> }> };
      const stats = data.items?.[0]?.statistics;
      if (!response.ok || !stats) {
        return { note: 'YouTube did not return counts for this channel.' };
      }
      let lastVideoTitle: string | null = null;
      let lastVideoViews: number | null = null;
      const videos = await fetch(
        `https://www.googleapis.com/youtube/v3/search?part=snippet&channelId=${encodeURIComponent(channelId)}&order=date&type=video&maxResults=1`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const videoBody = (await videos.json()) as { items?: Array<{ id?: { videoId?: string }; snippet?: { title?: string } }> };
      const videoId = videoBody.items?.[0]?.id?.videoId;
      lastVideoTitle = videoBody.items?.[0]?.snippet?.title || null;
      if (videoId) {
        const statsResponse = await fetch(
          `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(videoId)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const statsBody = (await statsResponse.json()) as { items?: Array<{ statistics?: { viewCount?: string } }> };
        if (statsBody.items?.[0]?.statistics?.viewCount) {
          lastVideoViews = Number(statsBody.items[0].statistics.viewCount);
        }
      }
      return {
        subscribers: Number(stats.subscriberCount || 0),
        views: Number(stats.viewCount || 0),
        videoCount: Number(stats.videoCount || 0),
        lastVideoTitle,
        lastVideoViews,
        note: null,
      };
    } catch {
      return { note: 'YouTube did not return counts for this channel.' };
    }
  }

  private async lookupBluesky(handle: string) {
    try {
      const response = await fetch(
        `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(handle)}`
      );
      const body = (await response.json()) as { followersCount?: number; postsCount?: number };
      if (!response.ok) return { note: 'Bluesky did not return this profile.' };
      return {
        subscribers: Number(body.followersCount || 0),
        views: null,
        videoCount: Number(body.postsCount || 0),
        note: null,
      };
    } catch {
      return { note: 'Bluesky did not return this profile.' };
    }
  }

  private async lookupReddit(subreddit: string) {
    try {
      const name = subreddit.replace(/^r\//, '');
      const response = await fetch(`https://www.reddit.com/r/${encodeURIComponent(name)}/about.json`, {
        headers: { 'User-Agent': 'voxera-competitors/1.0' },
      });
      const body = (await response.json()) as { data?: { subscribers?: number } };
      if (!response.ok) return { note: 'Reddit did not return this subreddit.' };
      return {
        subscribers: Number(body.data?.subscribers || 0),
        views: null,
        videoCount: null,
        note: null,
      };
    } catch {
      return { note: 'Reddit did not return this subreddit.' };
    }
  }

  private async lookupBusinessDiscovery(organizationId: string, provider: string, externalId: string) {
    if (provider !== 'instagram' && provider !== 'facebook' && provider !== 'tiktok' && provider !== 'linkedin') {
      return { note: dataPartnerNote('competitors') };
    }
    const token = await this.tokenFor(
      organizationId,
      provider === 'instagram' || provider === 'facebook' ? ['instagram', 'facebook', 'meta'] : [provider]
    );
    if (!token) return { note: dataPartnerNote('competitors') };
    try {
      if (provider === 'instagram') {
        const response = await fetch(
          `https://graph.facebook.com/v21.0/${encodeURIComponent(externalId)}?fields=followers_count,media_count,username`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        const body = (await response.json()) as {
          error?: { message?: string };
          followers_count?: number;
          media_count?: number;
        };
        if (!response.ok) return { note: body.error?.message || dataPartnerNote('competitors') };
        return {
          subscribers: Number(body.followers_count || 0),
          videoCount: Number(body.media_count || 0),
          note: null,
        };
      }
    } catch {
      // Official discovery is optional.
    }
    return { note: dataPartnerNote('competitors') };
  }

  private async tokenFor(organizationId: string, providers: string[]) {
    const account = await SocialProviderAccountModel.findOne({
      organizationId,
      provider: { $in: providers as SocialProviderType[] },
      status: 'active',
      deletedAt: null,
    });
    if (!account) return null;
    const credentials = await loadDecryptedCredentials(account._id.toString(), organizationId);
    return credentials?.accessToken || null;
  }
}

export const competitorIntelligenceService = new CompetitorIntelligenceService();
