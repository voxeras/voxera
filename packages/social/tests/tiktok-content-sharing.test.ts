import { TikTokProviderAdapter, readTikTokOptions } from '../src/providers/tiktok/tiktok.adapter';

const adapter = new TikTokProviderAdapter({ clientId: 'c', clientSecret: 's', redirectUri: 'http://x/cb' } as never);
const baseInput = {
  account: { id: 'a', providerAccountId: 'tt', providerAccountType: 'tiktok_creator', username: 'creator' },
  credentials: { accessToken: 'tok', credentialType: 'oauth2_user_token' as const },
  targetType: 'short',
  content: { text: 'Hello TikTok' },
  media: [{ id: 'v', url: 'https://cdn/v.mp4', mediaType: 'video', mimeType: 'video/mp4' }],
  thread: [],
  idempotencyKey: 'k',
};

function mockFetch(body: unknown, ok = true) {
  const fn = jest.fn().mockResolvedValue({ ok, status: ok ? 200 : 400, json: async () => body, text: async () => JSON.stringify(body) });
  global.fetch = fn as never;
  return fn;
}

describe('TikTok Content Sharing Guidelines', () => {
  it('posts privately when no visibility was chosen (older scheduled posts, RSS, imports)', async () => {
    const fetch = mockFetch({ data: { publish_id: 'p0' }, error: { code: 'ok' } });
    const result = await adapter.publish({ ...baseInput, providerOptions: {} } as never);
    expect(result.success).toBe(true);
    expect(JSON.parse(fetch.mock.calls[0][1].body).post_info.privacy_level).toBe('SELF_ONLY');
  });

  it('sends the cover frame chosen in Compose, and nothing when none was chosen', async () => {
    let fetch = mockFetch({ data: { publish_id: 'p1' }, error: { code: 'ok' } });
    await adapter.publish({ ...baseInput, providerOptions: { privacyLevel: 'SELF_ONLY', coverTimeMs: 2500.4 } } as never);
    expect(JSON.parse(fetch.mock.calls[0][1].body).post_info.video_cover_timestamp_ms).toBe(2500);
    fetch = mockFetch({ data: { publish_id: 'p2' }, error: { code: 'ok' } });
    await adapter.publish({ ...baseInput, providerOptions: { privacyLevel: 'SELF_ONLY' } } as never);
    expect(JSON.parse(fetch.mock.calls[0][1].body).post_info).not.toHaveProperty('video_cover_timestamp_ms');
  });

  it('refuses private branded content', async () => {
    mockFetch({});
    const result = await adapter.publish({ ...baseInput, providerOptions: { privacyLevel: 'SELF_ONLY', brandedContent: true } } as never);
    expect(result.error?.code).toBe('TIKTOK_BRANDED_PRIVATE');
  });

  it('sends exactly what the creator chose', async () => {
    const fetch = mockFetch({ data: { publish_id: 'p1' }, error: { code: 'ok' } });
    const result = await adapter.publish({
      ...baseInput,
      providerOptions: { privacyLevel: 'FOLLOWER_OF_CREATOR', disableComment: false, disableDuet: true, disableStitch: true, yourBrand: true },
    } as never);
    expect(result.success).toBe(true);
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.post_info).toMatchObject({
      privacy_level: 'FOLLOWER_OF_CREATOR',
      disable_comment: false,
      disable_duet: true,
      disable_stitch: true,
      brand_organic_toggle: true,
      brand_content_toggle: false,
    });
  });

  it('explains the unaudited-app restriction in plain words', async () => {
    mockFetch({ error: { code: 'unaudited_client_can_only_post_to_private_accounts', message: 'raw' } }, false);
    const result = await adapter.publish({ ...baseInput, providerOptions: { privacyLevel: 'PUBLIC_TO_EVERYONE' } } as never);
    expect(result.success).toBe(false);
    expect(result.error?.message).toMatch(/still in review/);
  });

  it('reads creator info TikTok returns', async () => {
    mockFetch({
      data: {
        creator_avatar_url: 'https://a/b.png',
        creator_username: 'creator',
        creator_nickname: 'Creator',
        privacy_level_options: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'],
        comment_disabled: false,
        duet_disabled: true,
        stitch_disabled: false,
        max_video_post_duration_sec: 600,
      },
      error: { code: 'ok' },
    });
    const info = await adapter.queryCreatorInfo(baseInput.credentials as never);
    expect(info).toMatchObject({ nickname: 'Creator', duetDisabled: true, privacyLevelOptions: ['PUBLIC_TO_EVERYONE', 'SELF_ONLY'], maxVideoPostDurationSec: 600 });
  });

  it('passes through only explicit choices (Compose leaves every interaction unticked by default)', () => {
    expect(readTikTokOptions({ privacyLevel: 'SELF_ONLY' })).toEqual({
      privacyLevel: 'SELF_ONLY', disableComment: false, disableDuet: false, disableStitch: false, yourBrand: false, brandedContent: false,
    });
  });
});
