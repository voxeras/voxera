import { MetaProviderAdapter } from '../src/providers/meta/meta.adapter';
import { YouTubeProviderAdapter } from '../src/providers/youtube/youtube.adapter';
import { resolveAccountCapabilities } from '../src/core/provider.capabilities';

function jsonRes(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    headers: { get: () => null },
  } as any;
}

describe('Product: Facebook + Instagram + YouTube engagement', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    global.fetch = originalFetch;
    jest.restoreAllMocks();
  });

  describe('TC-OAUTH: default scopes requested together', () => {
    it('Facebook connect asks for publishing, messaging, and engagement', async () => {
      const facebook = new MetaProviderAdapter(
        { clientId: 'app', clientSecret: 'secret', redirectUri: 'http://localhost/cb' },
        'facebook',
        'Facebook'
      );
      const url = await facebook.getAuthorizationUrl({ state: 'st' });
      const scope = new URL(url).searchParams.get('scope') || '';
      expect(scope).toContain('pages_manage_posts');
      expect(scope).toContain('pages_messaging');
      expect(scope).toContain('pages_read_engagement');
    });

    it('Instagram Login uses instagram.com only when the Instagram App ID is configured', async () => {
      const instagram = new MetaProviderAdapter(
        {
          clientId: 'ig-app',
          clientSecret: 'secret',
          redirectUri: 'http://localhost/cb',
          useInstagramLogin: true,
        },
        'instagram',
        'Instagram'
      );
      const url = await instagram.getAuthorizationUrl({ state: 'st' });
      expect(url).toContain('instagram.com/oauth/authorize');
      expect(url).not.toContain('facebook.com');
      expect(url).not.toContain('enable_fb_login');
      const scope = new URL(url).searchParams.get('scope') || '';
      expect(scope).toContain('instagram_business_content_publish');
      expect(scope).toContain('instagram_business_manage_messages');
      expect(scope).toContain('instagram_business_manage_comments');
      expect(scope).toContain('instagram_business_manage_insights');
    });

    it('Instagram connect uses Facebook Login when Instagram App ID is not configured', async () => {
      const instagram = new MetaProviderAdapter(
        { clientId: 'app', clientSecret: 'secret', redirectUri: 'http://localhost/cb' },
        'instagram',
        'Instagram'
      );
      const url = await instagram.getAuthorizationUrl({ state: 'st' });
      expect(url).toContain('facebook.com/v20.0/dialog/oauth');
      expect(url).not.toContain('instagram.com/oauth');
      const scope = new URL(url).searchParams.get('scope') || '';
      expect(scope).toContain('instagram_content_publish');
      expect(scope).toContain('pages_show_list');
    });

    it('combined Meta connect is the union of Facebook and Instagram scopes', async () => {
      const meta = new MetaProviderAdapter({
        clientId: 'app',
        clientSecret: 'secret',
        redirectUri: 'http://localhost/cb',
      });
      const url = await meta.getAuthorizationUrl({ state: 'st' });
      const scope = decodeURIComponent(new URL(url).searchParams.get('scope') || '');
      for (const required of [
        'pages_manage_posts',
        'pages_messaging',
        'instagram_content_publish',
        'instagram_manage_messages',
        'instagram_manage_insights',
      ]) {
        expect(scope).toContain(required);
      }
    });

    it('YouTube connect includes upload, comments (force-ssl), and analytics', async () => {
      const youtube = new YouTubeProviderAdapter({
        clientId: 'yt',
        clientSecret: 'secret',
        redirectUri: 'http://localhost/cb',
      });
      const url = await youtube.getAuthorizationUrl({ state: 'st' });
      const scope = decodeURIComponent(new URL(url).searchParams.get('scope') || '');
      expect(scope).toContain('youtube.upload');
      expect(scope).toContain('youtube.force-ssl');
      expect(scope).toContain('yt-analytics.readonly');
    });

    it('granted messaging scopes unlock inbox capabilities', () => {
      const fb = resolveAccountCapabilities('facebook', 'facebook_page', ['pages_messaging']);
      const ig = resolveAccountCapabilities('instagram', 'instagram_business', [
        'instagram_manage_messages',
      ]);
      expect(fb['messages.read']).toBe(true);
      expect(fb['messages.reply']).toBe(true);
      expect(ig['messages.read']).toBe(true);
      expect(ig['messages.reply']).toBe(true);

      const igLogin = resolveAccountCapabilities('instagram', 'instagram_business', [
        'instagram_business_manage_messages',
      ]);
      expect(igLogin['messages.read']).toBe(true);
      expect(igLogin['messages.reply']).toBe(true);
    });
  });

  describe('TC-WEBHOOK: Page and IG events normalize to inbox-shaped payloads', () => {
    const facebook = new MetaProviderAdapter(
      { clientId: 'app', clientSecret: 'secret', webhookSecret: 'secret' },
      'facebook',
      'Facebook'
    );

    it('parses Facebook Page Messenger events', async () => {
      const events = await facebook.parseWebhookEvent!(
        {
          object: 'page',
          entry: [
            {
              id: 'page-1',
              time: 1710000000,
              messaging: [
                {
                  sender: { id: 'psid-9' },
                  recipient: { id: 'page-1' },
                  timestamp: 1710000000000,
                  message: { mid: 'm-1', text: 'Hi brand' },
                },
              ],
            },
          ],
        },
        ''
      );

      expect(events).toHaveLength(1);
      expect(events[0].provider).toBe('facebook');
      expect(events[0].eventType).toBe('facebook.messaging');
      expect(events[0].providerAccountId).toBe('page-1');
      expect((events[0].payload as any).message.text).toBe('Hi brand');
    });

    it('parses Instagram comment change events', async () => {
      const instagram = new MetaProviderAdapter(
        { clientId: 'app', clientSecret: 'secret' },
        'instagram',
        'Instagram'
      );
      const events = await instagram.parseWebhookEvent!(
        {
          object: 'instagram',
          entry: [
            {
              id: 'ig-1',
              time: 1710000000,
              changes: [
                {
                  field: 'comments',
                  value: {
                    id: 'c-1',
                    text: 'Love this',
                    from: { id: 'u-1', username: 'viewer' },
                    media: { id: 'media-1' },
                  },
                },
              ],
            },
          ],
        },
        ''
      );

      expect(events[0].provider).toBe('instagram');
      expect(events[0].eventType).toBe('instagram.comments');
      expect((events[0].payload as any).text).toBe('Love this');
    });
  });

  describe('TC-INSIGHTS: last published post metrics', () => {
    it('fetches Facebook post insights', async () => {
      const facebook = new MetaProviderAdapter(
        { clientId: 'app', clientSecret: 'secret' },
        'facebook',
        'Facebook'
      );
      global.fetch = jest.fn(async (input: any) => {
        const url = String(input);
        if (url.includes('/insights')) {
          return jsonRes({
            data: [
              { name: 'post_impressions', values: [{ value: 1200 }] },
              { name: 'post_impressions_unique', values: [{ value: 900 }] },
              { name: 'post_engaged_users', values: [{ value: 80 }] },
              { name: 'post_clicks', values: [{ value: 12 }] },
            ],
          });
        }
        return jsonRes({
          likes: { summary: { total_count: 10 } },
          comments: { summary: { total_count: 3 } },
          shares: { count: 2 },
        });
      }) as any;

      const insights = await facebook.fetchPostInsights!({
        credentials: { accessToken: 'page-token' },
        providerPublicationId: 'page-1_99',
        account: {
          id: 'acc',
          providerAccountId: 'page-1',
          providerAccountType: 'facebook_page',
        },
      });

      expect(insights.provider).toBe('facebook');
      expect(insights.impressions).toBe(1200);
      expect(insights.reach).toBe(900);
      expect(insights.likes).toBe(10);
      expect(insights.comments).toBe(3);
      expect(insights.engagements).toBe(80);
    });

    it('fetches Instagram media insights', async () => {
      const instagram = new MetaProviderAdapter(
        { clientId: 'app', clientSecret: 'secret' },
        'instagram',
        'Instagram'
      );
      global.fetch = jest.fn(async (input: any) => {
        const url = String(input);
        if (url.includes('/insights')) {
          return jsonRes({
            data: [
              { name: 'impressions', values: [{ value: 500 }] },
              { name: 'reach', values: [{ value: 400 }] },
              { name: 'total_interactions', values: [{ value: 40 }] },
            ],
          });
        }
        return jsonRes({ like_count: 20, comments_count: 4 });
      }) as any;

      const insights = await instagram.fetchPostInsights!({
        credentials: { accessToken: 'page-token' },
        providerPublicationId: 'ig-media-1',
        account: {
          id: 'acc',
          providerAccountId: 'ig-1',
          providerAccountType: 'instagram_business',
        },
      });

      expect(insights.provider).toBe('instagram');
      expect(insights.impressions).toBe(500);
      expect(insights.likes).toBe(20);
      expect(insights.engagements).toBe(40);
    });

    it('fetches YouTube video statistics and optional analytics', async () => {
      const youtube = new YouTubeProviderAdapter({ clientId: 'yt', clientSecret: 's' });
      global.fetch = jest.fn(async (input: any) => {
        const url = String(input);
        if (url.includes('youtube/v3/videos')) {
          return jsonRes({
            items: [{ statistics: { viewCount: '1000', likeCount: '50', commentCount: '7' } }],
          });
        }
        if (url.includes('youtubeanalytics.googleapis.com')) {
          return jsonRes({
            columnHeaders: [{ name: 'video' }, { name: 'views' }, { name: 'shares' }],
            rows: [['vid-1', 1000, 3]],
          });
        }
        return jsonRes({});
      }) as any;

      const insights = await youtube.fetchPostInsights!({
        credentials: { accessToken: 'yt-token' },
        providerPublicationId: 'vid-1',
        account: {
          id: 'acc',
          providerAccountId: 'channel-1',
          providerAccountType: 'youtube_channel',
        },
      });

      expect(insights.provider).toBe('youtube');
      expect(insights.videoViews).toBe(1000);
      expect(insights.likes).toBe(50);
      expect(insights.comments).toBe(7);
      expect(insights.shares).toBe(3);
    });
  });

  describe('TC-INBOX: replies and YouTube comment poll', () => {
    it('sends a Facebook Messenger reply to the Page messages endpoint', async () => {
      const facebook = new MetaProviderAdapter(
        { clientId: 'app', clientSecret: 'secret' },
        'facebook',
        'Facebook'
      );
      global.fetch = jest.fn().mockResolvedValue(jsonRes({ message_id: 'mid-out-1' })) as any;

      const result = await facebook.sendReply!({
        credentials: { accessToken: 'page-token' },
        account: {
          id: 'acc',
          providerAccountId: 'page-1',
          providerAccountType: 'facebook_page',
        },
        providerConversationId: 'psid-9',
        customerId: 'psid-9',
        text: 'Thanks for writing in',
      });

      expect(result.providerMessageId).toBe('mid-out-1');
      const url = String((global.fetch as jest.Mock).mock.calls[0][0]);
      expect(url).toContain('/page-1/messages');
    });

    it('lists recent YouTube comment threads for inbox ingest', async () => {
      const youtube = new YouTubeProviderAdapter({ clientId: 'yt', clientSecret: 's' });
      global.fetch = jest.fn().mockResolvedValue(
        jsonRes({
          items: [
            {
              id: 'thread-1',
              snippet: {
                videoId: 'vid-1',
                topLevelComment: {
                  id: 'ytc-1',
                  snippet: {
                    authorDisplayName: 'Alex',
                    authorChannelId: { value: 'uc-alex' },
                    textOriginal: 'Great video',
                    publishedAt: '2026-09-01T00:00:00Z',
                  },
                },
              },
            },
          ],
        })
      ) as any;

      const comments = await youtube.listRecentComments!({
        credentials: { accessToken: 'yt-token' },
        account: {
          id: 'acc',
          providerAccountId: 'channel-1',
          providerAccountType: 'youtube_channel',
        },
      });

      expect(comments).toHaveLength(1);
      expect(comments[0].providerConversationId).toBe('comment:ytc-1');
      expect(comments[0].text).toBe('Great video');
      expect(comments[0].customer.name).toBe('Alex');
    });
  });
});
