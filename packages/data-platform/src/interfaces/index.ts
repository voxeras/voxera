export interface MetricSnapshotPayload {
  organizationId: string;
  workspaceId?: string;
  provider: string;
  socialProviderAccountId: string;
  contentId?: string;
  publicationId?: string;
  metricDate: Date;
  metrics: {
    impressions: number;
    reach: number;
    engagement: number;
    likes: number;
    comments: number;
    shares: number;
    saves: number;
    clicks: number;
    videoViews: number;
    watchTime: number;
    followers: number;
    profileViews: number;
  };
  metadata?: Record<string, unknown>;
}

export interface MetricAggregationFilter {
  organizationId: string;
  workspaceId?: string;
  provider?: string;
  socialProviderAccountId?: string;
  startDate: Date;
  endDate: Date;
}

export interface MetricAggregationResult {
  impressions: number;
  reach: number;
  engagement: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  clicks: number;
  videoViews: number;
  watchTime: number;
  followers: number;
  profileViews: number;
  recordCount: number;
}

export interface DataWarehouse {
  saveMetricSnapshot(snapshot: MetricSnapshotPayload): Promise<void>;
  aggregateMetrics(filter: MetricAggregationFilter): Promise<MetricAggregationResult>;
}

export interface AnalyticsQueryEngine {
  query(filter: MetricAggregationFilter): Promise<MetricAggregationResult>;
  evaluateCustomMetric(formula: string, baseMetrics: Record<string, number>): number;
}
