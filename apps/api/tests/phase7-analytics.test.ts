import { AnalyticsService } from '../src/modules/analytics/analytics.service';
import { AnalyticsAggregateModel } from '../src/database/models/analytics-aggregate.model';
import { SocialProviderAccountModel } from '../src/database/models/social-provider-account.model';
import { PublicationModel } from '../src/database/models/publication.model';
import { mockQuery } from './setup/mock-query';

describe('Phase 7 Analytics & Intelligence Service', () => {
  let service: AnalyticsService;

  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(AnalyticsAggregateModel, 'find').mockReturnValue(mockQuery([]));
    service = new AnalyticsService();
  });

  it('should return executive overview analytics data with metrics and growth timeline', async () => {
    jest.spyOn(AnalyticsAggregateModel, 'find').mockReturnValue(
      mockQuery([{ periodKey: '2026-11-01', impressions: 12000, reach: 9800, engagements: 950, clicks: 220, videoViews: 4500 }])
    );
    jest.spyOn(SocialProviderAccountModel, 'find').mockReturnValue(
      mockQuery([
        { provider: 'instagram', username: 'acme', metadata: { followersCount: 800 } },
        { provider: 'linkedin', username: 'acme', metadata: { followersCount: 200 } },
        { provider: 'x', username: 'acme', metadata: {} }, // no follower count: excluded from the chart
      ])
    );
    jest.spyOn(PublicationModel, 'find').mockReturnValue(mockQuery([]));
    jest.spyOn(PublicationModel, 'countDocuments').mockResolvedValue(0 as never);

    const result = await service.getOverview('org-1', 'ws-1');
    expect(result.totalImpressions).toBe(12000);
    expect(result.totalReach).toBe(9800);
    expect(result.growthTimeline.series.length).toBeGreaterThan(0);
    expect(result.channelDistribution.length).toBe(2);
  });

  it('should return channel breakdowns and best posting times computed from real post metrics', async () => {
    jest.spyOn(SocialProviderAccountModel, 'find').mockReturnValue(
      mockQuery([{ provider: 'instagram', username: 'acme', metadata: { followersCount: 1200 } }])
    );
    // Tuesday 09:00 UTC performs far better than Friday 18:00 UTC.
    jest.spyOn(PublicationModel, 'find').mockReturnValue(
      mockQuery([
        { publishedAt: new Date('2026-11-03T09:10:00Z'), publicationMetadata: { metrics: { engagements: 500 } } },
        { publishedAt: new Date('2026-11-10T09:40:00Z'), publicationMetadata: { metrics: { engagements: 300 } } },
        { publishedAt: new Date('2026-11-06T18:00:00Z'), publicationMetadata: { metrics: { engagements: 40 } } },
        { publishedAt: new Date('2026-11-07T12:00:00Z'), publicationMetadata: {} }, // no metrics: ignored
      ])
    );

    const result = await service.getChannels('org-1', 'ws-1');
    expect(result.providers).toHaveLength(1);
    expect(result.providers[0]).toMatchObject({ provider: 'instagram', followers: 1200 });
    expect(result.providers[0]).toHaveProperty('engagementRate');
    expect(result.bestPostingTimes[0]).toMatchObject({ day: 'Tuesday', time: '09:00' });
  });

  it('should return no best posting times when no post has metrics yet', async () => {
    jest.spyOn(SocialProviderAccountModel, 'find').mockReturnValue(mockQuery([]));
    jest.spyOn(PublicationModel, 'find').mockReturnValue(mockQuery([]));

    const result = await service.getChannels('org-1', 'ws-1');
    expect(result.bestPostingTimes).toEqual([]);
  });

  it('should aggregate audience demographics from network insights, never invent them', async () => {
    jest.spyOn(SocialProviderAccountModel, 'find').mockReturnValue(
      mockQuery([{ provider: 'instagram', metadata: { followersCount: 1000 } }])
    );
    jest.spyOn(PublicationModel, 'find').mockReturnValue(
      mockQuery([
        {
          provider: 'instagram',
          publicationMetadata: {
            insights: {
              age: [
                { label: '25-34', value: 60 },
                { label: '18-24', value: 40 },
              ],
              location: [{ label: 'India', value: 80 }],
            },
          },
        },
      ])
    );

    const result = await service.getAudience('org-1', 'ws-1');
    expect(result.ageDemographics.map((row) => row.label)).toEqual(['25-34', '18-24']);
    expect(result.ageDemographics[0].value).toBe(60);
    expect(result.topLocations[0]).toMatchObject({ label: 'India', value: 100 });
    expect(result.genderDistribution).toEqual([]); // network returned none
  });
});
