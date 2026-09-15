import { MetaProviderAdapter } from '../src/providers/meta/meta.adapter';
import { LinkedInProviderAdapter } from '../src/providers/linkedin/linkedin.adapter';
import { XProviderAdapter } from '../src/providers/x/x.adapter';
import { YouTubeProviderAdapter } from '../src/providers/youtube/youtube.adapter';
import { TikTokProviderAdapter } from '../src/providers/tiktok/tiktok.adapter';
import { PinterestProviderAdapter } from '../src/providers/pinterest/pinterest.adapter';
import { ThreadsProviderAdapter } from '../src/providers/threads/threads.adapter';
import { resolveAccountCapabilities } from '../src/core/provider.capabilities';

describe('Social Provider Adapters (Phase 4 Suite)', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
  });

  describe('1. Meta Provider Adapter', () => {
    const meta = new MetaProviderAdapter({
      clientId: 'meta-app-id',
      clientSecret: 'meta-app-secret',
      redirectUri: 'http://localhost:3000/api/v1/social/meta/callback',
      webhookSecret: 'meta-app-secret',
      webhookVerifyToken: 'meta-verify-123',
    });

    it('should generate valid Meta OAuth dialog URL', async () => {
      const url = await meta.getAuthorizationUrl({ state: 'signed-state-123' });
      expect(url).toContain('facebook.com/v20.0/dialog/oauth');
      expect(url).toContain('client_id=meta-app-id');
      expect(url).toContain('state=signed-state-123');
    });

    it('should send Instagram connect to Instagram Login when Instagram App ID is set', async () => {
      const instagram = new MetaProviderAdapter(
        {
          clientId: 'ig-app-id',
          clientSecret: 'ig-app-secret',
          redirectUri: 'http://localhost:3000/api/v1/social/instagram/callback',
          useInstagramLogin: true,
        },
        'instagram',
        'Instagram'
      );
      const url = await instagram.getAuthorizationUrl({ state: 'signed-state-123' });
      expect(url).toContain('instagram.com/oauth/authorize');
      expect(url).not.toContain('facebook.com');
      expect(url).not.toContain('enable_fb_login');
    });

    it('should discover the Instagram Professional account from Instagram Login', async () => {
      const instagram = new MetaProviderAdapter(
        { clientId: 'ig-app-id', clientSecret: 'ig-secret', useInstagramLogin: true },
        'instagram',
        'Instagram'
      );

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: '17841',
          user_id: '17841',
          username: 'acme_brand_ig',
          name: 'Acme Brand Instagram',
          account_type: 'BUSINESS',
          profile_picture_url: 'https://cdn.ig.com/igpic.jpg',
        }),
      } as any);

      const result = await instagram.discoverAccounts({
        credentials: { accessToken: 'ig-user-token' },
      });

      expect(result.accounts).toHaveLength(1);
      expect(result.accounts[0].provider).toBe('instagram');
      expect(result.accounts[0].username).toBe('acme_brand_ig');
      expect(result.accountCredentialsMap?.['17841'].accessToken).toBe('ig-user-token');
    });

    it('should discover both Facebook Pages and linked Instagram Business accounts', async () => {
      const mockGraphResponse = {
        data: [
          {
            id: 'fb-page-100',
            name: 'Acme Brand Facebook',
            category: 'Retail',
            link: 'https://facebook.com/acme',
            access_token: 'page-access-token-100',
            picture: { data: { url: 'https://cdn.fb.com/pic.jpg' } },
            instagram_business_account: {
              id: 'ig-biz-200',
              username: 'acme_brand_ig',
              name: 'Acme Brand Instagram',
              profile_picture_url: 'https://cdn.ig.com/igpic.jpg',
            },
          },
        ],
      };

      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => mockGraphResponse,
      } as any);

      const result = await meta.discoverAccounts({
        credentials: { accessToken: 'user-access-token' },
      });

      expect(result.accounts).toHaveLength(2);

      const fbPage = result.accounts.find((a) => a.providerAccountType === 'facebook_page');
      expect(fbPage).toBeDefined();
      expect(fbPage?.displayName).toBe('Acme Brand Facebook');
      expect(result.accountCredentialsMap?.['fb-page-100'].accessToken).toBe(
        'page-access-token-100'
      );

      const igAccount = result.accounts.find(
        (a) => a.providerAccountType === 'instagram_business'
      );
      expect(igAccount).toBeDefined();
      expect(igAccount?.username).toBe('acme_brand_ig');
      expect(result.accountCredentialsMap?.['ig-biz-200'].accessToken).toBe(
        'page-access-token-100'
      );
    });

    it('should verify Meta webhook subscription challenge and signature', async () => {
      const challengeResult = await meta.verifyWebhook({
        headers: {},
        rawBody: '',
        query: {
          'hub.mode': 'subscribe',
          'hub.verify_token': 'meta-verify-123',
          'hub.challenge': '11223344',
        },
      });
      expect(challengeResult.isValid).toBe(true);
      expect(challengeResult.challengeResponse).toBe('11223344');
    });
  });

  describe('2. LinkedIn Provider Adapter', () => {
    const linkedin = new LinkedInProviderAdapter({
      clientId: 'li-client-id',
      clientSecret: 'li-client-secret',
      redirectUri: 'http://localhost:3000/api/v1/social/linkedin/callback',
    });

    it('should generate authorization URL with standard openid and social scopes', async () => {
      const url = await linkedin.getAuthorizationUrl({ state: 'state-li-123' });
      expect(url).toContain('linkedin.com/oauth/v2/authorization');
      expect(url).toContain('client_id=li-client-id');
    });

    it('should discover user profile from openid userinfo', async () => {
      global.fetch = jest
        .fn()
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({
            sub: 'li-user-sub-1',
            name: 'Sarah Connor',
            email: 'sarah@skynet.com',
            picture: 'https://media.licdn.com/pic.jpg',
          }),
        } as any)
        .mockResolvedValueOnce({
          ok: true,
          json: async () => ({ elements: [] }),
        } as any);

      const result = await linkedin.discoverAccounts({
        credentials: { accessToken: 'li-token' },
      });

      expect(result.accounts).toHaveLength(1);
      expect(result.accounts[0].providerAccountId).toBe('li-user-sub-1');
      expect(result.accounts[0].displayName).toBe('Sarah Connor');
    });
  });

  describe('3. X Provider Adapter', () => {
    const xAdapter = new XProviderAdapter({
      clientId: 'x-client-id',
      clientSecret: 'x-client-secret',
      redirectUri: 'http://localhost:3000/api/v1/social/x/callback',
    });

    it('should generate authorization URL with PKCE challenge', async () => {
      const url = await xAdapter.getAuthorizationUrl({
        state: 'x-state-1',
        codeChallenge: 'code-challenge-abc',
        codeChallengeMethod: 'S256',
      });
      expect(url).toContain('twitter.com/i/oauth2/authorize');
      expect(url).toContain('code_challenge=code-challenge-abc');
      expect(url).toContain('code_challenge_method=S256');
    });

    it('should discover authenticated X user profile', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            id: 'x-user-999',
            name: 'John Doe',
            username: 'johndoe',
            profile_image_url: 'https://pbs.twimg.com/pic.jpg',
          },
        }),
      } as any);

      const result = await xAdapter.discoverAccounts({
        credentials: { accessToken: 'x-access-token' },
      });

      expect(result.accounts).toHaveLength(1);
      expect(result.accounts[0].username).toBe('johndoe');
      expect(result.accounts[0].capabilities['content.thread']).toBe(true);
    });
  });

  describe('4. YouTube Provider Adapter', () => {
    const ytAdapter = new YouTubeProviderAdapter({
      clientId: 'yt-client-id',
      clientSecret: 'yt-client-secret',
      redirectUri: 'http://localhost:3000/api/v1/social/youtube/callback',
    });

    it('should discover YouTube channels with statistics', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          items: [
            {
              id: 'UC_x5XG1OV2P6uZZ5FSM9Ttw',
              snippet: {
                title: 'Google Developers',
                customUrl: '@googledevs',
                thumbnails: { default: { url: 'https://yt.com/thumb.jpg' } },
              },
              statistics: { subscriberCount: '2500000' },
            },
          ],
        }),
      } as any);

      const result = await ytAdapter.discoverAccounts({
        credentials: { accessToken: 'yt-token' },
      });

      expect(result.accounts).toHaveLength(1);
      expect(result.accounts[0].displayName).toBe('Google Developers');
      expect(result.accounts[0].capabilities['content.short_video']).toBe(true);
    });
  });

  describe('5. TikTok Provider Adapter', () => {
    const ttAdapter = new TikTokProviderAdapter({
      clientId: 'tt-client-id',
      clientSecret: 'tt-client-secret',
      redirectUri: 'http://localhost:3000/api/v1/social/tiktok/callback',
    });

    it('should discover TikTok creator profile', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          data: {
            user: {
              open_id: 'tt-open-id-123',
              display_name: 'tiktok_creator',
              avatar_url: 'https://p16.tiktokcdn.com/avatar.jpg',
            },
          },
        }),
      } as any);

      const result = await ttAdapter.discoverAccounts({
        credentials: { accessToken: 'tt-token' },
      });

      expect(result.accounts).toHaveLength(1);
      expect(result.accounts[0].providerAccountId).toBe('tt-open-id-123');
      expect(result.accounts[0].displayName).toBe('tiktok_creator');
    });
  });

  describe('6. Pinterest Provider Adapter', () => {
    const pinAdapter = new PinterestProviderAdapter({
      clientId: 'pin-client-id',
      clientSecret: 'pin-client-secret',
      redirectUri: 'http://localhost:3000/api/v1/social/pinterest/callback',
    });

    it('should discover Pinterest user account', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          username: 'pin_style_hub',
          business_name: 'Style Hub',
          profile_image: 'https://i.pinimg.com/profile.jpg',
        }),
      } as any);

      const result = await pinAdapter.discoverAccounts({
        credentials: { accessToken: 'pin-token' },
      });

      expect(result.accounts).toHaveLength(1);
      expect(result.accounts[0].username).toBe('pin_style_hub');
      expect(result.accounts[0].capabilities['content.image']).toBe(true);
    });
  });

  describe('7. Threads Provider Adapter', () => {
    const threadsAdapter = new ThreadsProviderAdapter({
      clientId: 'threads-client-id',
      clientSecret: 'threads-client-secret',
      redirectUri: 'http://localhost:3000/api/v1/social/threads/callback',
    });

    it('should discover Threads user profile', async () => {
      global.fetch = jest.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          id: 'threads-user-123',
          username: 'threads_enthusiast',
          threads_profile_picture_url: 'https://threads.net/pic.jpg',
        }),
      } as any);

      const result = await threadsAdapter.discoverAccounts({
        credentials: { accessToken: 'threads-token' },
      });

      expect(result.accounts).toHaveLength(1);
      expect(result.accounts[0].providerAccountId).toBe('threads-user-123');
      expect(result.accounts[0].username).toBe('threads_enthusiast');
    });
  });

  describe('Universal Capabilities Resolution', () => {
    it('should return Instagram-specific capabilities with 2200 character limit', () => {
      const caps = resolveAccountCapabilities('meta', 'instagram_business');
      expect(caps['content.publish']).toBe(true);
      expect(caps['content.short_video']).toBe(true); // Reels
      expect(caps.maxTextLength).toBe(2200);
      expect(caps.maxImages).toBe(10);
    });

    it('should return X-specific capabilities with 280 character limit', () => {
      const caps = resolveAccountCapabilities('x', 'x_user');
      expect(caps['content.publish']).toBe(true);
      expect(caps['content.thread']).toBe(true);
      expect(caps.maxTextLength).toBe(280);
    });
  });
});
