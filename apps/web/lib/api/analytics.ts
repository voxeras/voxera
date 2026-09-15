import { apiClient } from './client';

export interface AnalyticsOverviewData {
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
    series: { name: string; color: string; data: number[] }[];
  };
  impressionsTimeline: {
    categories: string[];
    data: number[];
  };
  channelDistribution: {
    name: string;
    value: number;
    color: string;
  }[];
  topContent: {
    id: string;
    title: string;
    subtitle?: string;
    provider?: string;
    metric1: string | number;
    metric2: string | number;
    metric3: string | number;
  }[];
}

export interface SocialPerformanceData {
  providers: {
    provider: string;
    name: string;
    followers: number;
    growth: number;
    reach: number;
    engagementRate: number;
    postsCount: number;
  }[];
  bestPostingTimes: {
    day: string;
    time: string;
    score: number; // 0 - 100
  }[];
  timeline: {
    categories: string[];
    series: { name: string; color: string; data: number[] }[];
  };
}

export interface ContentPerformanceData {
  topPosts: {
    id: string;
    title: string;
    provider: string;
    metric1: number; // Impressions
    metric2: number; // Engagements
    metric3: string; // Rate
  }[];
  contentTypeBreakdown: {
    label: string;
    value: number;
    color: string;
  }[];
  hashtagPerformance: {
    label: string;
    value: number;
    color: string;
  }[];
}

export interface AudienceAnalyticsData {
  followerGrowth: {
    categories: string[];
    data: number[];
  };
  ageDemographics: {
    label: string;
    value: number;
    color: string;
  }[];
  genderDistribution: {
    name: string;
    value: number;
    color: string;
  }[];
  topLocations: {
    label: string;
    value: number;
    color: string;
  }[];
  unsupportedProviders?: string[];
}

export const analyticsApi = {
  async getOverview(params?: { dateRange?: string; comparison?: string; provider?: string }): Promise<AnalyticsOverviewData> {
    return apiClient.get<AnalyticsOverviewData>('/api/v1/analytics/overview', { params });
  },

  async getSocial(params?: { dateRange?: string; provider?: string }): Promise<SocialPerformanceData> {
    return apiClient.get<SocialPerformanceData>('/api/v1/analytics/social', { params });
  },

  async getContent(params?: { dateRange?: string; provider?: string }): Promise<ContentPerformanceData> {
    return apiClient.get<ContentPerformanceData>('/api/v1/analytics/content', { params });
  },

  async getLatestPosts(params?: { provider?: string }): Promise<{
    items: Array<{
      publicationId: string;
      provider: string;
      providerPublicationId?: string | null;
      publishedAt?: string | Date | null;
      contentPreview?: string;
      insights?: {
        impressions?: number;
        reach?: number;
        engagements?: number;
        likes?: number;
        comments?: number;
        shares?: number;
        videoViews?: number;
        fetchedAt?: string;
      };
      error?: string;
    }>;
  }> {
    return apiClient.get('/api/v1/analytics/posts/latest', { params });
  },

  async getAudience(params?: { dateRange?: string; provider?: string }): Promise<AudienceAnalyticsData> {
    return apiClient.get<AudienceAnalyticsData>('/api/v1/analytics/audience', { params });
  },
};
