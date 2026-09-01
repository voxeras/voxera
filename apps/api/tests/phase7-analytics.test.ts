import { AnalyticsService } from '../src/modules/analytics/analytics.service';
import { AnalyticsAggregateModel } from '../src/database/models/analytics-aggregate.model';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';
import { PublicationModel } from '../src/database/models/publication.model';

describe('Phase 7 Analytics & Intelligence Service', () => {
  let service: AnalyticsService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AnalyticsService();
  });

  it('should return executive overview analytics data with metrics and growth timeline', async () => {
    jest.spyOn(AnalyticsAggregateModel, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue([
          {
            impressions: 12000,
            reach: 9800,
            engagements: 950,
            clicks: 220,
            videoViews: 4500,
          },
        ]),
      }),
    } as any);

    jest.spyOn(SocialProviderAccountModel, 'find').mockResolvedValue([
      { provider: 'instagram' },
      { provider: 'linkedin' },
    ] as any);

    jest.spyOn(PublicationModel, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue([]),
      }),
    } as any);

    const result = await service.getOverview('org-1', 'ws-1');
    expect(result).toBeDefined();
    expect(result.totalImpressions).toBe(12000);
    expect(result.totalReach).toBe(9800);
    expect(result.growthTimeline.series.length).toBeGreaterThan(0);
    expect(result.channelDistribution.length).toBe(2);
  });

  it('should return channel-level performance breakdowns', async () => {
    const result = await service.getChannels('org-1', 'ws-1');
    expect(result.providers.length).toBeGreaterThan(0);
    expect(result.providers[0]).toHaveProperty('engagementRate');
  });

  it('should return audience demographics and top countries', async () => {
    const result = await service.getAudience('org-1', 'ws-1');
    expect(result.ageDemographics.length).toBeGreaterThan(0);
    expect(result.topCountries.length).toBeGreaterThan(0);
  });
});
