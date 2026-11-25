import { AnalyticsAggregateModel } from '../../database/models/analytics-aggregate.model';
import { PublicationModel } from '../../database/models/publication.model';
import { SocialProviderAccountModel } from '../../database/models/social-provider-account.model';

const PROVIDER_COLORS: Record<string, string> = {
  instagram: '#E1306C',
  linkedin: '#0A66C2',
  twitter: '#1DA1F2',
  x: '#1DA1F2',
  youtube: '#FF0000',
  facebook: '#1877F2',
  tiktok: '#000000',
  threads: '#000000',
  pinterest: '#BD081C',
};

const DEFAULT_PROVIDER_COLOR = '#6366F1';

export interface OverviewAnalyticsResponse {
  totalFollowers: number;
  followersChange: number;
  reach: number;
  reachChange: number;
  impressions: number;
  impressionsChange: number;
  engagement: number;
  engagementChange: number;
  engagementRate: number;
  engagementRateChange: number;
  clicks: number;
  clicksChange: number;
  videoViews: number;
  videoViewsChange: number;
  postsPublished: number;
  postsPublishedChange: number;
  growthTimeline: {
    categories: string[];
    series: Array<{ name: string; color: string; data: number[] }>;
  };
  impressionsTimeline: {
    categories: string[];
    data: number[];
  };
  channelDistribution: Array<{
    name: string;
    value: number;
    color: string;
  }>;
  topContent: Array<{
    id: string;
    title: string;
    subtitle?: string;
    provider?: string;
    metric1: string | number;
    metric2: string | number;
    metric3: string | number;
  }>;
  // Backward compatibility fields
  totalReach?: number;
  totalImpressions?: number;
  averageEngagementRate?: number;
  totalEngagements?: number;
  totalClicks?: number;
  totalVideoViews?: number;
}

export class AnalyticsService {
  public async getOverview(
    organizationId: string,
    workspaceId: string,
    _options?: { dateRange?: string; comparison?: string; provider?: string }
  ): Promise<OverviewAnalyticsResponse> {
    const aggregateQuery: Record<string, any> = {
      organizationId,
      deletedAt: null,
    };
    if (workspaceId) {
      aggregateQuery.workspaceId = workspaceId;
    }

    const aggregates = await AnalyticsAggregateModel.find(aggregateQuery)
      .sort({ periodKey: 1 })
      .limit(30);

    const accounts = await SocialProviderAccountModel.find({
      organizationId,
      deletedAt: null,
    });

    const pubQuery: Record<string, any> = {
      organizationId,
      status: 'published',
      deletedAt: null,
    };
    if (workspaceId) {
      pubQuery.workspaceId = workspaceId;
    }

    const [recentPubs, publishedCount] = await Promise.all([
      PublicationModel.find(pubQuery).sort({ publishedAt: -1 }).limit(10),
      PublicationModel.countDocuments(pubQuery),
    ]);

    let impressions = 0;
    let reach = 0;
    let engagements = 0;
    let clicks = 0;
    let videoViews = 0;
    let totalFollowers = 0;

    for (const acc of accounts) {
      const meta = (acc.metadata || {}) as Record<string, any>;
      const count = Number(meta.followersCount || meta.followerCount || meta.followers || 0);
      totalFollowers += count;
    }

    const timelineDates: string[] = [];
    const timelineImpressions: number[] = [];
    const timelineEngagements: number[] = [];

    for (const agg of aggregates) {
      impressions += agg.impressions || 0;
      reach += agg.reach || 0;
      engagements += agg.engagements || 0;
      clicks += agg.clicks || 0;
      videoViews += agg.videoViews || 0;

      if (agg.periodKey) {
        timelineDates.push(agg.periodKey);
        timelineImpressions.push(agg.impressions || 0);
        timelineEngagements.push(agg.engagements || 0);
      }
    }

    const engagementRate =
      impressions > 0
        ? Number(((engagements / impressions) * 100).toFixed(2))
        : 0;

    const growthTimeline = {
      categories: timelineDates,
      series:
        timelineDates.length > 0
          ? [
              { name: 'Impressions', color: '#6366F1', data: timelineImpressions },
              { name: 'Engagements', color: '#10B981', data: timelineEngagements },
            ]
          : [],
    };

    const impressionsTimeline = {
      categories: timelineDates,
      data: timelineImpressions,
    };

    const channelDistribution = accounts
      .map((acc) => {
        const provKey = (acc.provider || '').toLowerCase();
        const provName = acc.provider ? acc.provider.charAt(0).toUpperCase() + acc.provider.slice(1) : 'Channel';
        const meta = (acc.metadata || {}) as Record<string, any>;
        const accFollowers = Number(meta.followersCount || meta.followerCount || 0);
        return {
          name: acc.displayName || `${provName} (@${acc.username})`,
          value: accFollowers,
          color: PROVIDER_COLORS[provKey] || DEFAULT_PROVIDER_COLOR,
        };
      })
      .filter((item) => item.value > 0);

    const topContent = recentPubs.map((p) => {
      const text = p.content?.text || 'Untitled Post';
      const truncated = text.length > 60 ? text.substring(0, 57) + '...' : text;
      const provName = p.provider ? p.provider.charAt(0).toUpperCase() + p.provider.slice(1) : 'Social';
      const pubDate = p.publishedAt
        ? new Date(p.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
        : 'Recent';
      const meta = ((p.publicationMetadata as any)?.metrics || p.publicationMetadata || {}) as Record<string, any>;
      const imps = Number(meta.impressions || 0);
      const engs = Number(meta.engagements || 0);
      const rate = imps > 0 ? `${(((engs / imps) * 100)).toFixed(1)}%` : '0.0%';

      return {
        id: p._id.toString(),
        title: truncated,
        subtitle: `${provName} • ${pubDate}`,
        provider: p.provider,
        metric1: imps.toLocaleString(),
        metric2: engs.toLocaleString(),
        metric3: rate,
      };
    });

    return {
      totalFollowers,
      followersChange: 0,
      reach,
      reachChange: 0,
      impressions,
      impressionsChange: 0,
      engagement: engagements,
      engagementChange: 0,
      engagementRate,
      engagementRateChange: 0,
      clicks,
      clicksChange: 0,
      videoViews,
      videoViewsChange: 0,
      postsPublished: publishedCount,
      postsPublishedChange: 0,
      growthTimeline,
      impressionsTimeline,
      channelDistribution,
      topContent,
      // Backward compatibility aliases
      totalReach: reach,
      totalImpressions: impressions,
      averageEngagementRate: engagementRate,
      totalEngagements: engagements,
      totalClicks: clicks,
      totalVideoViews: videoViews,
    };
  }

  public async getChannels(
    organizationId: string,
    _workspaceId: string
  ): Promise<{
    providers: Array<{
      provider: string;
      name: string;
      followers: number;
      growth: number;
      reach: number;
      engagementRate: number;
      postsCount: number;
    }>;
    bestPostingTimes: Array<{ day: string; time: string; score: number }>;
    timeline: {
      categories: string[];
      series: Array<{ name: string; color: string; data: number[] }>;
    };
  }> {
    const accounts = await SocialProviderAccountModel.find({
      organizationId,
      deletedAt: null,
    });

    const providers = accounts.map((acc) => {
      const meta = (acc.metadata || {}) as Record<string, any>;
      const followers = Number(meta.followersCount || meta.followerCount || 0);
      const provName = acc.provider ? acc.provider.charAt(0).toUpperCase() + acc.provider.slice(1) : 'Channel';

      return {
        provider: acc.provider,
        name: acc.displayName || `${provName} (@${acc.username})`,
        followers,
        growth: 0,
        reach: 0,
        engagementRate: 0,
        postsCount: 0,
      };
    });

    const pubQuery: Record<string, any> = {
      organizationId,
      status: 'published',
      deletedAt: null,
    };
    if (_workspaceId) pubQuery.workspaceId = _workspaceId;

    const pubs = await PublicationModel.find(pubQuery).select('publishedAt publicationMetadata');
    const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    const buckets = new Map<string, number[]>();

    for (const publication of pubs) {
      if (!publication.publishedAt) continue;
      const metrics = ((publication.publicationMetadata as any)?.metrics || {}) as Record<string, unknown>;
      const hasEngagements = metrics.engagements != null && metrics.engagements !== '';
      const hasImpressions = metrics.impressions != null && metrics.impressions !== '';
      if (!hasEngagements && !hasImpressions) continue;
      const metric = Number(hasEngagements ? metrics.engagements : metrics.impressions);
      if (!Number.isFinite(metric)) continue;
      const published = new Date(publication.publishedAt);
      const key = `${days[published.getUTCDay()]}|${published.getUTCHours()}`;
      const values = buckets.get(key) || [];
      values.push(metric);
      buckets.set(key, values);
    }

    const means = [...buckets.entries()].map(([key, values]) => {
      const [day, hour] = key.split('|');
      return {
        day,
        time: `${String(hour).padStart(2, '0')}:00`,
        mean: values.reduce((sum, value) => sum + value, 0) / values.length,
      };
    });
    const maxMean = Math.max(0, ...means.map((item) => item.mean));
    const bestPostingTimes =
      maxMean > 0
        ? means
            .map((item) => ({
              day: item.day,
              time: item.time,
              score: Math.round((100 * item.mean) / maxMean),
            }))
            .sort((a, b) => b.score - a.score)
        : [];

    const aggregateQuery: Record<string, any> = { organizationId, deletedAt: null };
    if (_workspaceId) aggregateQuery.workspaceId = _workspaceId;
    const aggregates = await AnalyticsAggregateModel.find(aggregateQuery).sort({ periodKey: 1 }).limit(30);
    const categories: string[] = [];
    const impressions: number[] = [];
    const engagements: number[] = [];
    for (const aggregate of aggregates) {
      if (!aggregate.periodKey) continue;
      categories.push(aggregate.periodKey);
      impressions.push(aggregate.impressions || 0);
      engagements.push(aggregate.engagements || 0);
    }

    return {
      providers,
      bestPostingTimes,
      timeline: {
        categories,
        series:
          categories.length > 0
            ? [
                { name: 'Impressions', color: '#6366F1', data: impressions },
                { name: 'Engagements', color: '#10B981', data: engagements },
              ]
            : [],
      },
    };
  }

  public async getContent(
    organizationId: string,
    workspaceId: string
  ): Promise<{
    topPosts: Array<{
      id: string;
      title: string;
      provider: string;
      metric1: number;
      metric2: number;
      metric3: string;
    }>;
    contentTypeBreakdown: Array<{ label: string; value: number; color: string }>;
    hashtagPerformance: Array<{ label: string; value: number; color: string }>;
  }> {
    const pubQuery: Record<string, any> = {
      organizationId,
      status: 'published',
      deletedAt: null,
    };
    if (workspaceId) {
      pubQuery.workspaceId = workspaceId;
    }

    const recentPubs = await PublicationModel.find(pubQuery).sort({ publishedAt: -1 }).limit(10);

    const topPosts = recentPubs.map((p) => {
      const text = p.content?.text || 'Untitled Post';
      const truncated = text.length > 50 ? text.substring(0, 47) + '...' : text;
      const meta = ((p.publicationMetadata as any)?.metrics || p.publicationMetadata || {}) as Record<string, any>;
      const imps = Number(meta.impressions || 0);
      const engs = Number(meta.engagements || 0);
      const rate = imps > 0 ? `${(((engs / imps) * 100)).toFixed(1)}%` : '0.0%';

      return {
        id: p._id.toString(),
        title: truncated,
        provider: p.provider || 'unknown',
        metric1: imps,
        metric2: engs,
        metric3: rate,
      };
    });

    const typeCounts = new Map<string, number>();
    const tagScores = new Map<string, number>();
    const published = await PublicationModel.find({
      organizationId,
      status: 'published',
      deletedAt: null,
      ...(workspaceId ? { workspaceId } : {}),
    }).limit(200);
    for (const publication of published) {
      const kind = publication.targetType || 'post';
      typeCounts.set(kind, (typeCounts.get(kind) || 0) + 1);
      const meta = ((publication.publicationMetadata as any)?.metrics || {}) as Record<string, any>;
      const value = Number(meta.impressions || meta.engagements || 0);
      if (!value) continue;
      for (const tag of publication.content?.hashtags || []) {
        const label = tag.startsWith('#') ? tag : `#${tag}`;
        tagScores.set(label, (tagScores.get(label) || 0) + value);
      }
      const text = publication.content?.text || '';
      for (const match of text.match(/#[A-Za-z0-9_]+/g) || []) {
        tagScores.set(match, (tagScores.get(match) || 0) + value);
      }
    }
    const colors = ['#6366F1', '#10B981', '#F59E0B', '#EF4444', '#0EA5E9'];
    const contentTypeBreakdown = [...typeCounts.entries()].map(([label, value], index) => ({
      label,
      value,
      color: colors[index % colors.length],
    }));
    const hashtagPerformance = [...tagScores.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([label, value], index) => ({
        label,
        value,
        color: colors[index % colors.length],
      }));

    let partnerHashtags: Array<{ label: string; value: number; color: string }> = [];
    try {
      const { queryDataPartner } = await import('../../common/services/data-partner.service');
      const partner = await queryDataPartner({ kind: 'hashtags', query: organizationId, providers: [] });
      partnerHashtags = partner.rows
        .filter((row) => row.text && row.metrics?.volume)
        .map((row, index) => ({
          label: String(row.text),
          value: Number(row.metrics?.volume || 0),
          color: colors[index % colors.length],
        }));
    } catch {
      partnerHashtags = [];
    }

    return {
      topPosts,
      contentTypeBreakdown,
      hashtagPerformance: hashtagPerformance.length ? hashtagPerformance : partnerHashtags,
    };
  }

  public async getAudience(
    organizationId: string,
    workspaceId: string
  ): Promise<{
    followerGrowth: {
      categories: string[];
      data: number[];
    };
    ageDemographics: Array<{ label: string; value: number; color: string }>;
    genderDistribution: Array<{ name: string; value: number; color: string }>;
    topLocations: Array<{ label: string; value: number; color: string }>;
    unsupportedProviders: string[];
  }> {
    const accounts = await SocialProviderAccountModel.find({
      organizationId,
      deletedAt: null,
    });

    let totalFollowers = 0;
    for (const acc of accounts) {
      const meta = (acc.metadata || {}) as Record<string, any>;
      totalFollowers += Number(meta.followersCount || meta.followerCount || 0);
    }

    const pubQuery: Record<string, unknown> = {
      organizationId,
      status: 'published',
      deletedAt: null,
    };
    if (workspaceId) pubQuery.workspaceId = workspaceId;
    const publications = await PublicationModel.find(pubQuery)
      .select('publicationMetadata provider')
      .limit(200)
      .lean();

    const ageTotals = new Map<string, number>();
    const genderTotals = new Map<string, number>();
    const locationTotals = new Map<string, number>();
    for (const publication of publications) {
      const insights = (publication.publicationMetadata as { insights?: Record<string, any> } | undefined)?.insights;
      if (!insights) continue;
      for (const row of Array.isArray(insights.age) ? insights.age : []) {
        const label = String(row.label || '').trim();
        const value = Number(row.value);
        if (!label || !Number.isFinite(value) || value <= 0) continue;
        ageTotals.set(label, (ageTotals.get(label) || 0) + value);
      }
      for (const row of Array.isArray(insights.gender) ? insights.gender : []) {
        const name = String(row.name || row.label || '').trim();
        const value = Number(row.value);
        if (!name || !Number.isFinite(value) || value <= 0) continue;
        genderTotals.set(name, (genderTotals.get(name) || 0) + value);
      }
      for (const row of Array.isArray(insights.location) ? insights.location : []) {
        const label = String(row.label || '').trim();
        const value = Number(row.value);
        if (!label || !Number.isFinite(value) || value <= 0) continue;
        locationTotals.set(label, (locationTotals.get(label) || 0) + value);
      }
    }

    const colors = ['#6366F1', '#22C55E', '#F59E0B', '#EF4444', '#0EA5E9', '#8B5CF6'];
    const toShare = (totals: Map<string, number>, asName = false) => {
      const sum = [...totals.values()].reduce((acc, value) => acc + value, 0);
      return [...totals.entries()]
        .sort((left, right) => right[1] - left[1])
        .slice(0, 8)
        .map(([label, value], index) =>
          asName
            ? { name: label, value: sum ? Math.round((value / sum) * 100) : value, color: colors[index % colors.length] }
            : { label, value: sum ? Math.round((value / sum) * 100) : value, color: colors[index % colors.length] }
        );
    };

    return {
      followerGrowth: {
        categories: totalFollowers > 0 ? ['Current'] : [],
        data: totalFollowers > 0 ? [totalFollowers] : [],
      },
      ageDemographics: toShare(ageTotals) as Array<{ label: string; value: number; color: string }>,
      genderDistribution: toShare(genderTotals, true) as Array<{ name: string; value: number; color: string }>,
      topLocations: toShare(locationTotals) as Array<{ label: string; value: number; color: string }>,
      unsupportedProviders: [],
    };
  }
}
