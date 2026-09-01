import { analyticsApi } from '../lib/api/analytics';

describe('Frontend Phase D: Analytics & Intelligence API', () => {
  it('should fetch executive overview analytics data', async () => {
    const data = await analyticsApi.getOverview({ dateRange: '30d' });
    expect(data).toBeDefined();
    expect(data.totalFollowers).toBeGreaterThan(0);
    expect(data.growthTimeline.series.length).toBeGreaterThan(0);
    expect(data.channelDistribution.length).toBeGreaterThan(0);
    expect(data.topContent.length).toBeGreaterThan(0);
  });

  it('should fetch channel-specific social performance data', async () => {
    const data = await analyticsApi.getSocial({ dateRange: '30d' });
    expect(data).toBeDefined();
    expect(data.providers.length).toBeGreaterThan(0);
    expect(data.bestPostingTimes.length).toBeGreaterThan(0);
  });

  it('should fetch content engagement leaderboard & breakdowns', async () => {
    const data = await analyticsApi.getContent({ dateRange: '30d' });
    expect(data).toBeDefined();
    expect(data.topPosts.length).toBeGreaterThan(0);
    expect(data.contentTypeBreakdown.length).toBeGreaterThan(0);
  });

  it('should fetch audience demographics with fallback handling', async () => {
    const data = await analyticsApi.getAudience({ dateRange: '30d' });
    expect(data).toBeDefined();
    expect(data.ageDemographics.length).toBeGreaterThan(0);
    expect(data.genderDistribution.length).toBeGreaterThan(0);
  });
});
