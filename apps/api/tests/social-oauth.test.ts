import { SocialOAuthService } from '../src/modules/social/social-oauth.service';
import { ProviderRegistry } from '@voxera/social';
import { SocialConnectionSessionModel } from '../src/database/models/social-connection-session.model';
import { OutboxEventModel } from '../src/database/models/outbox-event.model';
import {
  SocialOAuthStateInvalidError,
  SocialOAuthStateExpiredError,
} from '@voxera/social';

describe('Social OAuth & Connection Flow (Phase 4 Suite)', () => {
  let mockRegistry: ProviderRegistry;
  let oauthService: SocialOAuthService;

  const mockUser: any = {
    id: '507f1f77bcf86cd799439011',
    email: 'creator@voxera.ai',
  };

  const mockTenantContext: any = {
    organizationId: '607f1f77bcf86cd799439022',
    workspaceId: '707f1f77bcf86cd799439033',
    orgRole: 'admin',
  };

  beforeEach(() => {
    jest.clearAllMocks();

    mockRegistry = new ProviderRegistry({
      meta: {
        clientId: 'test-meta-app-id',
        clientSecret: 'test-meta-secret',
        redirectUri: 'http://localhost:3000/api/v1/social/meta/callback',
      },
    });

    oauthService = new SocialOAuthService(mockRegistry);

    // Mock Mongoose models
    jest.spyOn(OutboxEventModel, 'create').mockResolvedValue({} as any);
  });

  describe('Authorization URL Generation & State Binding', () => {
    it('should generate authorization URL bound to user, organization, and workspaces', async () => {
      const { authorizationUrl, state } = await oauthService.getAuthorizationUrl(
        'meta',
        mockUser,
        mockTenantContext,
        ['707f1f77bcf86cd799439033']
      );

      expect(authorizationUrl).toContain('facebook.com/v20.0/dialog/oauth');
      expect(authorizationUrl).toContain(`client_id=test-meta-app-id`);
      expect(authorizationUrl).toContain(`state=${encodeURIComponent(state)}`);
      expect(state).toContain('.');
    });

    it('should write social.connection.started outbox event on initialization', async () => {
      await oauthService.getAuthorizationUrl('meta', mockUser, mockTenantContext);
      expect(OutboxEventModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          eventType: 'social.connection.started',
        })
      );
    });
  });

  describe('OAuth State Security & Tamper Verification', () => {
    it('should reject tampered state signatures', async () => {
      const { state } = await oauthService.getAuthorizationUrl(
        'meta',
        mockUser,
        mockTenantContext
      );

      const [payload, signature] = state.split('.');
      const tamperedState = `${payload}.tampered_signature_12345`;

      await expect(
        oauthService.handleCallback('meta', 'mock-code', tamperedState)
      ).rejects.toThrow(SocialOAuthStateInvalidError);
    });

    it('should reject malformed state strings', async () => {
      await expect(
        oauthService.handleCallback('meta', 'mock-code', 'invalid-state-no-dot')
      ).rejects.toThrow(SocialOAuthStateInvalidError);
    });

    it('should reject state with provider mismatch', async () => {
      const { state } = await oauthService.getAuthorizationUrl(
        'meta',
        mockUser,
        mockTenantContext
      );

      // Pass state generated for 'meta' to 'x' callback
      await expect(oauthService.handleCallback('x', 'mock-code', state)).rejects.toThrow(
        SocialOAuthStateInvalidError
      );
    });
  });

  describe('Callback Code Exchange & Discovery Session Creation', () => {
    it('should exchange code, discover accounts, and persist encrypted connection session', async () => {
      const adapter = mockRegistry.get('meta');

      jest.spyOn(adapter, 'exchangeAuthorizationCode').mockResolvedValue({
        accessToken: 'mock-long-lived-meta-token',
        expiresIn: 5184000,
        tokenType: 'bearer',
      });

      jest.spyOn(adapter, 'discoverAccounts').mockResolvedValue({
        accounts: [
          {
            provider: 'meta',
            providerAccountId: 'page-1234',
            providerAccountType: 'facebook_page',
            username: 'voxera_brand',
            displayName: 'Voxera Official',
            profilePictureUrl: 'https://cdn.fb.com/pic.jpg',
            profileUrl: 'https://facebook.com/voxera',
            metadata: {},
            capabilities: {} as any,
          },
        ],
        primaryCredentials: { accessToken: 'mock-long-lived-meta-token' },
      });

      jest.spyOn(SocialConnectionSessionModel, 'create').mockResolvedValue({
        _id: 'session-id-999',
        organizationId: mockTenantContext.organizationId,
        userId: mockUser.id,
        provider: 'meta',
        requestedWorkspaceIds: [mockTenantContext.workspaceId],
      } as any);

      const { state } = await oauthService.getAuthorizationUrl(
        'meta',
        mockUser,
        mockTenantContext
      );

      const result = await oauthService.handleCallback('meta', 'valid-auth-code', state);

      expect(result.sessionId).toBe('session-id-999');
      expect(result.discoveredAccounts).toHaveLength(1);
      expect(result.discoveredAccounts[0].displayName).toBe('Voxera Official');
      expect(SocialConnectionSessionModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: mockTenantContext.organizationId,
          userId: mockUser.id,
          provider: 'meta',
          status: 'pending',
        })
      );
    });
  });
});
