import { analyticsApi } from '../lib/api/analytics';
import { publicationsApi } from '../lib/api/publications';

describe('Web product cases: insights API clients', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
  });

  it('loads latest Facebook, Instagram, and YouTube post insights', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          items: [
            { publicationId: 'p1', provider: 'facebook', insights: { impressions: 10 } },
            { publicationId: 'p2', provider: 'instagram', insights: { impressions: 20 } },
            { publicationId: 'p3', provider: 'youtube', insights: { videoViews: 30 } },
          ],
        },
      }),
    }) as any;

    const data = await analyticsApi.getLatestPosts({ provider: 'all' });
    expect(data.items).toHaveLength(3);
    expect(data.items.map((item) => item.provider)).toEqual(['facebook', 'instagram', 'youtube']);
  });

  it('loads insights for a single published post', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        success: true,
        data: {
          provider: 'instagram',
          providerPublicationId: 'ig-1',
          fetchedAt: '2026-09-15T00:00:00.000Z',
          impressions: 500,
          engagements: 40,
        },
      }),
    }) as any;

    const insights = await publicationsApi.getInsights('pub-1');
    expect(insights.provider).toBe('instagram');
    expect(insights.impressions).toBe(500);
  });
});
