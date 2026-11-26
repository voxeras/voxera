import { listeningApi } from '../lib/api/listening';
import { mockApi, forbidden } from './helpers/mock-api';

describe('Frontend Phase I: Social Listening & Monitoring API', () => {
  it('lists listening streams', async () => {
    mockApi({ 'GET /api/v1/listening/streams': [{ id: 's1', name: 'Brand', keywords: ['voxera'] }] });
    expect((await listeningApi.listStreams())[0].keywords).toEqual(['voxera']);
  });

  it('passes feed filters to the API', async () => {
    const { calls } = mockApi({ 'GET /api/v1/listening/feed': [{ id: 'mn1', sentiment: 'positive' }] });
    const feed = await listeningApi.getFeed({ sentiment: 'positive' });
    expect(feed[0].sentiment).toBe('positive');
    expect(calls[0].query.get('sentiment')).toBe('positive');
  });

  it('lists alert rules and surfaces plan errors', async () => {
    mockApi({ 'GET /api/v1/listening/alerts': [{ id: 'al1', name: 'Spike' }] });
    expect(await listeningApi.listAlerts()).toHaveLength(1);

    mockApi({ 'GET /api/v1/listening/alerts': forbidden() });
    await expect(listeningApi.listAlerts()).rejects.toMatchObject({ statusCode: 403 });
  });
});
