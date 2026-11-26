import { analyticsApi } from '../lib/api/analytics';
import { mockApi, forbidden } from './helpers/mock-api';

describe('Frontend Phase D: Analytics & Intelligence API', () => {
  it('fetches the executive overview with the requested date range', async () => {
    const overview = { totalFollowers: 1200, growthTimeline: { categories: ['d1'], series: [] }, channelDistribution: [], topContent: [] };
    const { calls } = mockApi({ 'GET /api/v1/analytics/overview': overview });

    const data = await analyticsApi.getOverview({ dateRange: '30d' });

    expect(data).toEqual(overview);
    expect(calls[0].query.get('dateRange')).toBe('30d');
  });

  it('returns channel performance and best posting times as sent by the API', async () => {
    const social = { providers: [{ provider: 'instagram' }], bestPostingTimes: [{ day: 'Tuesday', time: '09:00', score: 100 }] };
    mockApi({ 'GET /api/v1/analytics/social': social });
    await expect(analyticsApi.getSocial({ dateRange: '30d' })).resolves.toEqual(social);
  });

  it('returns content and audience analytics from their endpoints', async () => {
    mockApi({
      'GET /api/v1/analytics/content': { topPosts: [{ id: 'p1' }], contentTypeBreakdown: [] },
      'GET /api/v1/analytics/audience': { ageDemographics: [], genderDistribution: [] },
    });
    expect((await analyticsApi.getContent({ dateRange: '30d' })).topPosts).toHaveLength(1);
    expect((await analyticsApi.getAudience({ dateRange: '30d' })).ageDemographics).toEqual([]);
  });

  it('surfaces plan errors instead of inventing analytics', async () => {
    mockApi({ 'GET /api/v1/analytics/overview': forbidden() });
    await expect(analyticsApi.getOverview({ dateRange: '30d' })).rejects.toMatchObject({ statusCode: 403 });
  });
});
