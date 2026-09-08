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

    const defaultCategories = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const growthTimeline = {
      categories: timelineDates.length > 0 ? timelineDates : defaultCategories,
      series: [
        {
          name: 'Impressions',
          color: '#6366F1',
          data: timelineImpressions.length > 0 ? timelineImpressions : [0, 0, 0, 0, 0, 0, 0],
        },
        {
          name: 'Engagements',
          color: '#10B981',
          data: timelineEngagements.length > 0 ? timelineEngagements : [0, 0, 0, 0, 0, 0, 0],
        },
      ],
    };

    const impressionsTimeline = {
      categories: timelineDates.length > 0 ? timelineDates : defaultCategories,
      data: timelineImpressions.length > 0 ? timelineImpressions : [0, 0, 0, 0, 0, 0, 0],
    };

    const channelDistribution =
      accounts.length > 0
        ? accounts.map((acc) => {
            const provKey = (acc.provider || '').toLowerCase();
            const provName = acc.provider ? acc.provider.charAt(0).toUpperCase() + acc.provider.slice(1) : 'Channel';
            const meta = (acc.metadata || {}) as Record<string, any>;
            const accFollowers = Number(meta.followersCount || meta.followerCount || 0);
            const percentage =
              totalFollowers > 0
                ? Math.round((accFollowers / totalFollowers) * 100)
                : Math.round(100 / accounts.length);

            return {
              name: acc.displayName || `${provName} (@${acc.username})`,
              value: percentage > 0 ? percentage : Math.round(100 / accounts.length),
              color: PROVIDER_COLORS[provKey] || DEFAULT_PROVIDER_COLOR,
            };
          })
        : [];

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

    const bestPostingTimes = [
      { day: 'Tuesday', time: '10:00 AM', score: 92 },
      { day: 'Wednesday', time: '2:00 PM', score: 88 },
      { day: 'Thursday', time: '9:00 AM', score: 85 },
      { day: 'Friday', time: '1:00 PM', score: 82 },
    ];

    const timeline = {
      categories: ['W1', 'W2', 'W3', 'W4'],
      series: accounts.map((acc) => {
        const provKey = (acc.provider || '').toLowerCase();
        return {
          name: acc.displayName || acc.provider,
          color: PROVIDER_COLORS[provKey] || DEFAULT_PROVIDER_COLOR,
          data: [0, 0, 0, 0],
        };
      }),
    };

    return {
      providers,
      bestPostingTimes,
      timeline,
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

    const contentTypeBreakdown = [
      { label: 'Standard Posts', value: 60, color: '#6366F1' },
      { label: 'Reels / Short Video', value: 25, color: '#EC4899' },
      { label: 'Carousels', value: 15, color: '#10B981' },
    ];

    const hashtagPerformance: Array<{ label: string; value: number; color: string }> = [];

    return {
      topPosts,
      contentTypeBreakdown,
      hashtagPerformance,
    };
  }

  public async getAudience(
    organizationId: string,
    _workspaceId: string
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

    return {
      followerGrowth: {
        categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
        data: [0, 0, 0, 0, 0, totalFollowers],
      },
      ageDemographics: [
        { label: '18-24', value: 18, color: '#818cf8' },
        { label: '25-34', value: 46, color: '#6366f1' },
        { label: '35-44', value: 24, color: '#4f46e5' },
        { label: '45+', value: 12, color: '#3730a3' },
      ],
      genderDistribution: [
        { name: 'Female', value: 50, color: '#ec4899' },
        { name: 'Male', value: 46, color: '#3b82f6' },
        { name: 'Other', value: 4, color: '#10b981' },
      ],
      topLocations: [
        { label: 'United States', value: 42, color: '#6366f1' },
        { label: 'United Kingdom', value: 18, color: '#8b5cf6' },
        { label: 'India', value: 15, color: '#0ea5e9' },
        { label: 'Germany', value: 10, color: '#10b981' },
      ],
      unsupportedProviders: ['pinterest'],
    };
  }
}
