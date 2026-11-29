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

    global.fetch = jest.fn(async (input: any, init?: any) => {
      const url = String(input);
      if (url.includes('graph.facebook.com') && url.includes('/media_publish')) {
        return jsonRes({ id: 'ig_media_1' });
      }
      if (url.includes('graph.facebook.com') && url.includes('/media')) {
        return jsonRes({ id: 'ig_container_1' });
      }
      if (url.includes('graph.facebook.com') && url.includes('/photos')) {
        return jsonRes({ id: 'fb_photo_1', post_id: 'page-12345_99' });
      }
      if (url.includes('graph.facebook.com') && url.includes('/feed')) {
        return jsonRes({ id: 'page-12345_99' });
      }
      if (url.includes('graph.facebook.com')) {
        return jsonRes({ id: 'ig_media_1', permalink: 'https://instagram.com/p/real' });
      }
      if (url.includes('api.twitter.com/2/tweets')) {
        const body = JSON.parse(init?.body || '{}');
        const id = body.reply ? `x_tweet_reply_${body.reply.in_reply_to_tweet_id}` : 'x_tweet_root';
        return jsonRes({ data: { id } });
      }
      if (url.includes('api.linkedin.com/v2/ugcPosts')) {
        return jsonRes({ id: 'urn:li:share:1' });
      }
      if (url.includes('upload/youtube/v3/videos')) {
        return {
          ok: true,
          status: 200,
          headers: { get: (name: string) => (name === 'location' ? 'https://youtube.upload/session' : null) },
          json: async () => ({}),
        } as any;
      }
      if (url.includes('youtube.upload/session') || url.includes('cdn') || url.includes('http://cdn')) {
        if (init?.method === 'PUT') {
          return jsonRes({ id: 'yt123' });
        }
        return {
          ok: true,
          status: 200,
          arrayBuffer: async () => new Uint8Array([1, 2, 3]).buffer,
          json: async () => ({}),
          headers: { get: () => null },
        } as any;
      }
      if (url.includes('open.tiktokapis.com')) {
        return jsonRes({ data: { publish_id: 'tt1' } });
      }
      if (url.includes('api.pinterest.com/v5/pins')) {
        return jsonRes({ id: 'pin1', link: 'https://pinterest.com/pin/pin1' });
      }
      if (url.includes('graph.threads.net') && url.includes('threads_publish')) {
        return jsonRes({ id: 'th_pub_1' });
      }
      if (url.includes('graph.threads.net')) {
        return jsonRes({ id: 'th_container_1' });
      }
      return jsonRes({ id: 'generic' });
    }) as any;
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
    expect(result.providerPublicationId).toBe('ig_media_1');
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
    expect(result.providerPublicationId).toBe('x_tweet_root');
    expect(result.executionPlan).toHaveLength(3);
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
    expect(youtube.providerPublicationId).toBe('yt123');

    const tiktok = await registry.get('tiktok').publish({
      account: { id: 'a6', providerAccountId: 'tt-acc', providerAccountType: 'tiktok_creator' },
      credentials: { accessToken: 't', credentialType: 'oauth2_user_token' },
      targetType: 'short',
      content: { text: 'TikTok video' },
      media: [{ id: 'vid2', url: 'http://cdn/v2.mp4', mediaType: 'video', mimeType: 'video/mp4' }],
      thread: [],
      providerOptions: { privacyLevel: 'PUBLIC_TO_EVERYONE' },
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

function jsonRes(data: unknown) {
  return {
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: async () => data,
  } as any;
}
