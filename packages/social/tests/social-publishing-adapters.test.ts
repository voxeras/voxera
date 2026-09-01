import { ProviderRegistry } from '../src/registry/provider.registry';

describe('Social Publishing Adapters (Phase 6 Suite)', () => {
  let registry: ProviderRegistry;

  beforeEach(() => {
    registry = new ProviderRegistry({
      meta: { clientId: 'meta-client', clientSecret: 'meta-secret' },
      linkedin: { clientId: 'li-client', clientSecret: 'li-secret' },
      x: { clientId: 'x-client', clientSecret: 'x-secret' },
      youtube: { clientId: 'yt-client', clientSecret: 'yt-secret' },
      tiktok: { clientId: 'tt-client', clientSecret: 'tt-secret' },
      pinterest: { clientId: 'pin-client', clientSecret: 'pin-secret' },
      threads: { clientId: 'th-client', clientSecret: 'th-secret' },
    });
  });

  it('should execute Meta Facebook Page publishing and return post ID', async () => {
    const adapter = registry.get('meta');
    const result = await adapter.publish({
      account: {
        id: 'acc-1',
        providerAccountId: 'page-12345',
        providerAccountType: 'facebook_page',
      },
      credentials: { accessToken: 'mock-page-token', credentialType: 'page_access_token' },
      targetType: 'post',
      content: { text: 'Hello Facebook Page!', hashtags: ['voxera'] },
      media: [],
      thread: [],
      providerOptions: {},
      idempotencyKey: 'idem-fb-1',
    });

    expect(result.success).toBe(true);
    expect(result.providerPublicationId).toContain('page-12345_');
    expect(result.executionPlan).toBeDefined();
  });

  it('should execute Meta Instagram publishing with container creation step', async () => {
    const adapter = registry.get('meta');
    const result = await adapter.publish({
      account: {
        id: 'acc-2',
        providerAccountId: 'ig-98765',
        providerAccountType: 'instagram_business',
      },
      credentials: { accessToken: 'mock-ig-token', credentialType: 'page_access_token' },
      targetType: 'post',
      content: { text: 'Instagram Visual Post', hashtags: ['design'] },
      media: [{ id: 'm-1', url: 'https://cdn.voxera.io/img.jpg', mediaType: 'image', mimeType: 'image/jpeg' }],
      thread: [],
      providerOptions: {},
      idempotencyKey: 'idem-ig-1',
    });

    expect(result.success).toBe(true);
    expect(result.providerPublicationId).toContain('ig_post_');
    expect(result.executionPlan?.some((s) => s.step === 'create_ig_container')).toBe(true);
    expect(result.executionPlan?.some((s) => s.step === 'publish_ig_container')).toBe(true);
  });

  it('should execute X thread publishing and record all thread steps', async () => {
    const adapter = registry.get('x');
    const result = await adapter.publish({
      account: {
        id: 'acc-3',
        providerAccountId: 'x-user-1',
        providerAccountType: 'x_user',
      },
      credentials: { accessToken: 'mock-x-token', credentialType: 'oauth2_user_token' },
      targetType: 'post',
      content: { text: 'Root Tweet in thread' },
      media: [],
      thread: [
        { position: 1, text: 'Second tweet in thread' },
        { position: 2, text: 'Third tweet in thread' },
      ],
      providerOptions: {},
      idempotencyKey: 'idem-x-thread',
    });

    expect(result.success).toBe(true);
    expect(result.providerPublicationId).toContain('x_tweet_');
    expect(result.executionPlan).toHaveLength(3); // 1 root + 2 thread items
    expect(result.executionPlan?.[1].step).toBe('publish_thread_item_1');
    expect(result.executionPlan?.[2].step).toBe('publish_thread_item_2');
  });

  it('should execute LinkedIn, YouTube, TikTok, Pinterest, and Threads publishing', async () => {
    const linkedin = await registry.get('linkedin').publish({
      account: { id: 'a4', providerAccountId: 'org-li', providerAccountType: 'linkedin_organization' },
      credentials: { accessToken: 't', credentialType: 'oauth2_user_token' },
      targetType: 'post',
      content: { text: 'LinkedIn update' },
      media: [],
      thread: [],
      providerOptions: {},
      idempotencyKey: 'idem-li',
    });
    expect(linkedin.success).toBe(true);

    const youtube = await registry.get('youtube').publish({
      account: { id: 'a5', providerAccountId: 'yt-chan', providerAccountType: 'youtube_channel' },
      credentials: { accessToken: 't', credentialType: 'oauth2_user_token' },
      targetType: 'video',
      content: { text: 'YouTube video desc' },
      media: [{ id: 'vid', url: 'http://cdn/v.mp4', mediaType: 'video', mimeType: 'video/mp4' }],
      thread: [],
      providerOptions: { title: 'New Video' },
      idempotencyKey: 'idem-yt',
    });
    expect(youtube.success).toBe(true);

    const tiktok = await registry.get('tiktok').publish({
      account: { id: 'a6', providerAccountId: 'tt-acc', providerAccountType: 'tiktok_creator' },
      credentials: { accessToken: 't', credentialType: 'oauth2_user_token' },
      targetType: 'short',
      content: { text: 'TikTok video' },
      media: [{ id: 'vid2', url: 'http://cdn/v2.mp4', mediaType: 'video', mimeType: 'video/mp4' }],
      thread: [],
      providerOptions: {},
      idempotencyKey: 'idem-tt',
    });
    expect(tiktok.success).toBe(true);

    const pinterest = await registry.get('pinterest').publish({
      account: { id: 'a7', providerAccountId: 'pin-acc', providerAccountType: 'pinterest_user' },
      credentials: { accessToken: 't', credentialType: 'oauth2_user_token' },
      targetType: 'pin',
      content: { text: 'Pin description' },
      media: [{ id: 'pimg', url: 'http://cdn/pin.jpg', mediaType: 'image', mimeType: 'image/jpeg' }],
      thread: [],
      providerOptions: { boardId: 'board-123' },
      idempotencyKey: 'idem-pin',
    });
    expect(pinterest.success).toBe(true);

    const threads = await registry.get('threads').publish({
      account: { id: 'a8', providerAccountId: 'th-acc', providerAccountType: 'threads_user' },
      credentials: { accessToken: 't', credentialType: 'oauth2_user_token' },
      targetType: 'post',
      content: { text: 'Threads post' },
      media: [],
      thread: [],
      providerOptions: {},
      idempotencyKey: 'idem-threads',
    });
    expect(threads.success).toBe(true);
  });
});
