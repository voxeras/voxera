import { listeningApi } from '../lib/api/listening';

describe('Frontend Phase I: Social Listening & Monitoring API', () => {
  it('should list listening streams and query definitions', async () => {
    const streams = await listeningApi.listStreams();
    expect(streams).toBeDefined();
    expect(streams.length).toBeGreaterThan(0);
    expect(streams[0].keywords.length).toBeGreaterThan(0);
  });

  it('should fetch real-time listening feed with sentiment analytics', async () => {
    const feed = await listeningApi.getFeed();
    expect(feed).toBeDefined();
    expect(feed.length).toBeGreaterThan(0);
    expect(feed[0]).toHaveProperty('sentiment');
    expect(feed[0]).toHaveProperty('sentimentScore');
  });

  it('should list configured spike alert rules', async () => {
    const alerts = await listeningApi.listAlerts();
    expect(alerts).toBeDefined();
    expect(alerts.length).toBeGreaterThan(0);
    expect(alerts[0].thresholdType).toBeDefined();
  });
});
