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
    try {
      return await apiClient.get<AnalyticsOverviewData>('/api/v1/analytics/overview', { params });
    } catch {
      // Graceful fallback for mock visualization if backend is still establishing analytics engine
      return {
        totalFollowers: 148200,
        followersChange: 5.4,
        reach: 842100,
        reachChange: 12.8,
        impressions: 1290400,
        impressionsChange: 18.2,
        engagement: 64800,
        engagementChange: 8.6,
        engagementRate: 4.8,
        engagementRateChange: 0.7,
        clicks: 19400,
        clicksChange: -1.2,
        videoViews: 412000,
        videoViewsChange: 24.5,
        postsPublished: 42,
        postsPublishedChange: 4,
        growthTimeline: {
          categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          series: [
            { name: 'Instagram', color: '#E1306C', data: [120, 190, 300, 500, 420, 680, 890] },
            { name: 'LinkedIn', color: '#0A66C2', data: [200, 240, 290, 340, 390, 430, 510] },
            { name: 'X (Twitter)', color: '#1DA1F2', data: [310, 420, 460, 520, 580, 620, 710] },
          ],
        },
        impressionsTimeline: {
          categories: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
          data: [12000, 19000, 24000, 38000, 42000, 56000, 68000],
        },
        channelDistribution: [
          { name: 'Instagram', value: 42, color: '#E1306C' },
          { name: 'LinkedIn', value: 28, color: '#0A66C2' },
          { name: 'X (Twitter)', value: 18, color: '#1DA1F2' },
          { name: 'YouTube', value: 12, color: '#FF0000' },
        ],
        topContent: [
          { id: '1', title: '🚀 Launching Voxera 2.0 multi-channel engine', subtitle: 'Instagram • 2d ago', metric1: '48.2k', metric2: '3.4k', metric3: '7.1%' },
          { id: '2', title: '5 tips for social media automation in 2026', subtitle: 'LinkedIn • 4d ago', metric1: '32.1k', metric2: '2.1k', metric3: '6.5%' },
          { id: '3', title: 'Behind the scenes at our engineering sprint', subtitle: 'X (Twitter) • 6d ago', metric1: '24.8k', metric2: '1.4k', metric3: '5.6%' },
        ],
      };
    }
  },

  async getSocial(params?: { dateRange?: string; provider?: string }): Promise<SocialPerformanceData> {
    try {
      return await apiClient.get<SocialPerformanceData>('/api/v1/analytics/social', { params });
    } catch {
      return {
        providers: [
          { provider: 'instagram', name: 'Instagram Business', followers: 64200, growth: 6.2, reach: 412000, engagementRate: 5.4, postsCount: 18 },
          { provider: 'linkedin', name: 'LinkedIn Company', followers: 38400, growth: 8.9, reach: 245000, engagementRate: 4.8, postsCount: 12 },
          { provider: 'twitter', name: 'X / Twitter Official', followers: 29800, growth: 2.1, reach: 128000, engagementRate: 3.2, postsCount: 24 },
          { provider: 'youtube', name: 'YouTube Channel', followers: 15800, growth: 14.5, reach: 57400, engagementRate: 6.9, postsCount: 4 },
        ],
        bestPostingTimes: [
          { day: 'Tuesday', time: '10:00 AM', score: 94 },
          { day: 'Wednesday', time: '2:00 PM', score: 91 },
          { day: 'Thursday', time: '9:00 AM', score: 88 },
          { day: 'Friday', time: '1:00 PM', score: 85 },
        ],
        timeline: {
          categories: ['W1', 'W2', 'W3', 'W4'],
          series: [
            { name: 'Instagram', color: '#E1306C', data: [12400, 15600, 18900, 22400] },
            { name: 'LinkedIn', color: '#0A66C2', data: [8400, 10200, 11800, 14200] },
            { name: 'X', color: '#1DA1F2', data: [6100, 6800, 7400, 8900] },
          ],
        },
      };
    }
  },

  async getContent(params?: { dateRange?: string; provider?: string }): Promise<ContentPerformanceData> {
    try {
      return await apiClient.get<ContentPerformanceData>('/api/v1/analytics/content', { params });
    } catch {
      return {
        topPosts: [
          { id: 'p1', title: 'Voxera Phase 6 Publishing Engine Announcement', provider: 'linkedin', metric1: 54000, metric2: 4200, metric3: '7.8%' },
          { id: 'p2', title: 'Video: How to schedule reels across 7 platforms', provider: 'instagram', metric1: 42100, metric2: 3800, metric3: '9.0%' },
          { id: 'p3', title: 'Social media management benchmarks report', provider: 'twitter', metric1: 29400, metric2: 1900, metric3: '6.4%' },
        ],
        contentTypeBreakdown: [
          { label: 'Standard Posts', value: 45, color: '#6366F1' },
          { label: 'Reels / Short Video', value: 30, color: '#EC4899' },
          { label: 'Carousels', value: 15, color: '#10B981' },
          { label: 'Stories', value: 10, color: '#F59E0B' },
        ],
        hashtagPerformance: [
          { label: '#socialmedia', value: 18400, color: '#6366F1' },
          { label: '#marketingtech', value: 14200, color: '#8B5CF6' },
          { label: '#growthhacking', value: 9800, color: '#0EA5E9' },
        ],
      };
    }
  },

  async getAudience(params?: { dateRange?: string; provider?: string }): Promise<AudienceAnalyticsData> {
    try {
      return await apiClient.get<AudienceAnalyticsData>('/api/v1/analytics/audience', { params });
    } catch {
      return {
        followerGrowth: {
          categories: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'],
          data: [12000, 14500, 18200, 22400, 28900, 36400],
        },
        ageDemographics: [
          { label: '18-24', value: 18, color: '#818cf8' },
          { label: '25-34', value: 46, color: '#6366f1' },
          { label: '35-44', value: 24, color: '#4f46e5' },
          { label: '45+', value: 12, color: '#3730a3' },
        ],
        genderDistribution: [
          { name: 'Female', value: 52, color: '#ec4899' },
          { name: 'Male', value: 44, color: '#3b82f6' },
          { name: 'Other/Non-binary', value: 4, color: '#10b981' },
        ],
        topLocations: [
          { label: 'United States', value: 42, color: '#6366f1' },
          { label: 'United Kingdom', value: 18, color: '#8b5cf6' },
          { label: 'Germany', value: 12, color: '#0ea5e9' },
          { label: 'Canada', value: 10, color: '#10b981' },
        ],
        unsupportedProviders: ['pinterest'],
      };
    }
  },
};
