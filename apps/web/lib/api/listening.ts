import { apiClient } from './client';
import type { ListeningStream, ListeningMention, ListeningAlertRule } from '../../features/listening/types/listening.types';

export const listeningApi = {
  async listStreams(): Promise<ListeningStream[]> {
    try {
      return await apiClient.get<ListeningStream[]>('/api/v1/listening/streams');
    } catch {
      return [
        {
          id: 'str-1',
          name: 'Voxera Brand & Competitor Watch',
          description: 'Tracks mentions of @voxera, #Voxera, and major social SaaS competitors.',
          keywords: ['Voxera', 'voxera.com', '#socialmediamanagement', 'Hootsuite', 'SproutSocial'],
          excludedKeywords: ['voxera error debug'],
          languages: ['en'],
          providers: ['twitter', 'linkedin', 'facebook'],
          isActive: true,
          mentionsCount: 1420,
          positivePct: 78,
          negativePct: 6,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 30).toISOString(),
        },
        {
          id: 'str-2',
          name: 'AI Agentic Coding Trends',
          description: 'Industry conversations around next-gen AI developer workflows.',
          keywords: ['Agentic AI', '#AIAssistant', 'DeepMind'],
          providers: ['twitter', 'linkedin'],
          isActive: true,
          mentionsCount: 840,
          positivePct: 84,
          negativePct: 3,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
        },
      ];
    }
  },

  async getStream(streamId: string): Promise<ListeningStream> {
    try {
      return await apiClient.get<ListeningStream>(`/api/v1/listening/streams/${streamId}`);
    } catch {
      const streams = await this.listStreams();
      return streams.find((s) => s.id === streamId) || streams[0];
    }
  },

  async createStream(data: Partial<ListeningStream>): Promise<ListeningStream> {
    try {
      return await apiClient.post<ListeningStream>('/api/v1/listening/streams', data);
    } catch {
      return {
        id: `str-${Date.now()}`,
        name: data.name || 'Untitled Stream',
        description: data.description,
        keywords: data.keywords || [],
        excludedKeywords: data.excludedKeywords || [],
        providers: data.providers || ['twitter', 'linkedin'],
        isActive: true,
        mentionsCount: 0,
        positivePct: 0,
        negativePct: 0,
        createdAt: new Date().toISOString(),
      };
    }
  },

  async getFeed(params?: { streamId?: string; sentiment?: string; provider?: string }): Promise<ListeningMention[]> {
    try {
      return await apiClient.get<ListeningMention[]>('/api/v1/listening/feed', { params });
    } catch {
      return [
        {
          id: 'men-1',
          streamId: params?.streamId || 'str-1',
          provider: 'twitter',
          author: {
            name: 'Sarah Connor',
            handle: '@sarah_c',
            followersCount: 14200,
            isVerified: true,
          },
          content: 'Just tested the new multi-channel scheduling engine on @voxera — incredible UI speed and zero flakiness on video carousels! 🚀',
          sentiment: 'positive',
          sentimentScore: 0.94,
          matchedKeywords: ['@voxera'],
          engagement: { likes: 142, retweets: 28, replies: 12 },
          createdAt: new Date(Date.now() - 1000 * 60 * 15).toISOString(),
        },
        {
          id: 'men-2',
          streamId: params?.streamId || 'str-1',
          provider: 'linkedin',
          author: {
            name: 'Tech Enterprise Review',
            handle: 'Tech Enterprise Group',
            followersCount: 84000,
          },
          content: 'Comparing Hootsuite vs Voxera for mid-market teams in 2026: Why unified RBAC and multi-workspace tenancy make a difference.',
          sentiment: 'neutral',
          sentimentScore: 0.15,
          matchedKeywords: ['Voxera', 'Hootsuite'],
          engagement: { likes: 310, shares: 45 },
          createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(),
        },
        {
          id: 'men-3',
          streamId: params?.streamId || 'str-1',
          provider: 'twitter',
          author: {
            name: 'Dev Marketer',
            handle: '@dev_marketer_x',
            followersCount: 3200,
          },
          content: 'Had a momentary rate-limit glitch with LinkedIn token refresh on #Voxera yesterday, but support resolved it in minutes.',
          sentiment: 'mixed',
          sentimentScore: 0.05,
          matchedKeywords: ['#Voxera'],
          engagement: { likes: 14, replies: 3 },
          createdAt: new Date(Date.now() - 1000 * 60 * 300).toISOString(),
        },
      ];
    }
  },

  async listAlerts(): Promise<ListeningAlertRule[]> {
    try {
      return await apiClient.get<ListeningAlertRule[]>('/api/v1/listening/alerts');
    } catch {
      return [
        {
          id: 'alt-1',
          streamId: 'str-1',
          streamName: 'Voxera Brand & Competitor Watch',
          name: 'Viral Negative Sentiment Spike Alert',
          thresholdType: 'negative_sentiment_spike',
          thresholdValue: 25, // >25% negative in 1h
          channels: ['email', 'in_app'],
          enabled: true,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 5).toISOString(),
        },
        {
          id: 'alt-2',
          streamId: 'str-1',
          streamName: 'Voxera Brand & Competitor Watch',
          name: 'High Impact Influencer Mention',
          thresholdType: 'influencer_mention',
          thresholdValue: 50000, // >50k followers
          channels: ['in_app', 'webhook'],
          enabled: true,
          createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 10).toISOString(),
        },
      ];
    }
  },

  async createAlert(data: Partial<ListeningAlertRule>): Promise<ListeningAlertRule> {
    try {
      return await apiClient.post<ListeningAlertRule>('/api/v1/listening/alerts', data);
    } catch {
      return {
        id: `alt-${Date.now()}`,
        streamId: data.streamId || 'str-1',
        streamName: data.streamName || 'Default Stream',
        name: data.name || 'Untitled Alert Rule',
        thresholdType: data.thresholdType || 'volume_spike',
        thresholdValue: data.thresholdValue || 50,
        channels: data.channels || ['in_app'],
        enabled: data.enabled ?? true,
        createdAt: new Date().toISOString(),
      };
    }
  },
};
