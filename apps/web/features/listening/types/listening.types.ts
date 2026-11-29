export type SentimentType = 'positive' | 'neutral' | 'negative' | 'mixed';

export interface ListeningMention {
  id: string;
  streamId: string;
  queryId?: string;
  provider: string;
  author: {
    name: string;
    handle: string;
    avatar?: string;
    followersCount?: number;
    isVerified?: boolean;
  };
  content: string;
  url?: string;
  sentiment: SentimentType;
  sentimentScore: number; // -1.0 to 1.0
  matchedKeywords: string[];
  engagement: {
    likes?: number;
    retweets?: number;
    replies?: number;
    shares?: number;
  };
  createdAt: string;
}

export interface ListeningStream {
  id: string;
  streamId?: string;
  queryId?: string;
  name: string;
  description?: string;
  keywords: string[];
  excludedKeywords?: string[];
  languages?: string[];
  providers: string[];
  enabled?: boolean;
  isActive: boolean;
  mentionsCount: number;
  positivePct: number;
  negativePct: number;
  note?: string | null;
  createdAt: string;
}

export interface ListeningAlertRule {
  id: string;
  streamId: string;
  queryId?: string;
  streamName: string;
  name: string;
  thresholdType: 'volume_spike' | 'negative_sentiment_spike' | 'influencer_mention' | 'relative_spike';
  thresholdValue: number; // e.g. 50 mentions/hr or 30% negative
  channels: ('email' | 'in_app' | 'webhook')[];
  enabled: boolean;
  createdAt: string;
}
