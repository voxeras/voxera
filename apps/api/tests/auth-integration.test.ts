import http from 'http';
import { createApp } from '../src/app';
import { UserModel } from '../src/database/models/user.model';
import { SessionModel } from '../src/database/models/session.model';
import { AuthIdentityModel } from '../src/database/models/auth-identity.model';
import { PasswordResetTokenModel } from '../src/database/models/password-reset-token.model';
import { EmailVerificationTokenModel } from '../src/database/models/email-verification-token.model';
import { passwordService } from '../src/modules/auth/password.service';
import { tokenService } from '../src/modules/auth/token.service';
import { oAuthStateService } from '../src/modules/auth/oauth/oauth-state.service';
import { googleOAuthProvider } from '../src/modules/auth/oauth/google-oauth.provider';

describe('Auth Integration Endpoints (Phase 2 Full Suite)', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll((done) => {
    process.env.NODE_ENV = 'test';
    const app = createApp();
    server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address === 'object') {
        baseUrl = `http://127.0.0.1:${address.port}`;
      }
      done();
    });
  });

  afterAll((done) => {
    if (server) {
      server.close(done);
    } else {
      done();
    }
  });

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  // 1. REGISTRATION
  describe('POST /api/v1/auth/register', () => {
    it('should register a new user, issue tokens, and set HttpOnly refresh cookie', async () => {
      jest.spyOn(UserModel, 'findOne').mockResolvedValue(null);
      const mockCreatedUser: any = {
        _id: '507f1f77bcf86cd799439011',
        email: 'john.doe@voxera.io',
        firstName: 'John',
        lastName: 'Doe',
        status: 'active',
        platformRole: 'user',
        emailVerified: false,
      };
      jest.spyOn(UserModel, 'create').mockResolvedValue(mockCreatedUser as any);
      jest.spyOn(AuthIdentityModel, 'create').mockResolvedValue({} as any);
      jest.spyOn(EmailVerificationTokenModel, 'create').mockResolvedValue({} as any);
      const mockSession: any = {
        _id: 'sess-reg-1',
        userId: mockCreatedUser._id,
        isValid: true,
      };
      jest.spyOn(SessionModel, 'create').mockResolvedValue(mockSession as any);

      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'john.doe@voxera.io',
          password: 'SecurePassword123!',
          firstName: 'John',
          lastName: 'Doe',
        }),
      });

      expect(res.status).toBe(201);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.user.email).toBe('john.doe@voxera.io');
      expect(json.data.accessToken).toBeDefined();
      expect(res.headers.get('set-cookie')).toContain('voxera_refresh_token');
      expect(res.headers.get('set-cookie')).toContain('HttpOnly');
    });

    it('should return 409 Conflict if email already exists', async () => {
      jest.spyOn(UserModel, 'findOne').mockResolvedValue({ _id: 'existing-id' } as any);

      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'duplicate@voxera.io',
          password: 'SecurePassword123!',
          firstName: 'Jane',
          lastName: 'Doe',
        }),
      });

      expect(res.status).toBe(409);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('CONFLICT');
    });

    it('should return 400 Validation Error on weak password', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'valid@voxera.io',
          password: 'weak',
          firstName: 'Jane',
          lastName: 'Doe',
        }),
      });

      expect(res.status).toBe(400);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('VALIDATION_ERROR');
    });
  });

  // 2. LOGIN
  describe('POST /api/v1/auth/login', () => {
    it('should log in successfully with valid credentials', async () => {
      const password = 'StrongPassword123!';
      const passwordHash = await passwordService.hashPassword(password);
      const mockUser: any = {
        _id: '507f1f77bcf86cd799439011',
        email: 'login.test@voxera.io',
        passwordHash,
        firstName: 'Login',
        lastName: 'User',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(UserModel, 'findOne').mockResolvedValue(mockUser);
      jest.spyOn(SessionModel, 'create').mockResolvedValue({
        _id: 'sess-login-1',
        userId: mockUser._id,
        isValid: true,
      } as any);

      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'login.test@voxera.io',
          password,
        }),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.success).toBe(true);
      expect(json.data.user.email).toBe('login.test@voxera.io');
      expect(json.data.accessToken).toBeDefined();
    });

    it('should return 401 Unauthorized on invalid password', async () => {
      const passwordHash = await passwordService.hashPassword('CorrectPassword123!');
      const mockUser: any = {
        _id: '507f1f77bcf86cd799439011',
        email: 'wrong.pass@voxera.io',
        passwordHash,
        status: 'active',
      };
      jest.spyOn(UserModel, 'findOne').mockResolvedValue(mockUser);

      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'wrong.pass@voxera.io',
          password: 'IncorrectPassword123!',
        }),
      });

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('UNAUTHORIZED');
    });

    it('should return 403 Forbidden if user is suspended', async () => {
      const password = 'CorrectPassword123!';
      const passwordHash = await passwordService.hashPassword(password);
      const mockUser: any = {
        _id: '507f1f77bcf86cd799439011',
        email: 'suspended@voxera.io',
        passwordHash,
        status: 'suspended',
      };
      jest.spyOn(UserModel, 'findOne').mockResolvedValue(mockUser);

      const res = await fetch(`${baseUrl}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'suspended@voxera.io',
          password,
        }),
      });

      expect(res.status).toBe(403);
      const json = await res.json();
      expect(json.success).toBe(false);
      expect(json.error.code).toBe('FORBIDDEN');
    });
  });

  // 3. REFRESH & REUSE DETECTION
  describe('POST /api/v1/auth/refresh', () => {
    it('should rotate refresh token and issue new access token', async () => {
      const rawRefreshToken = tokenService.generateOpaqueRefreshToken();
      const tokenHash = tokenService.hashToken(rawRefreshToken);

      const mockSession: any = {
        _id: 'sess-refresh-1',
        userId: 'user-ref-1',
        refreshTokenHash: tokenHash,
        tokenFamily: 'family-1',
        isValid: true,
        expiresAt: new Date(Date.now() + 1000000),
        save: jest.fn().mockResolvedValue(true),
      };

      const mockUser: any = {
        _id: 'user-ref-1',
        email: 'ref@voxera.io',
        status: 'active',
      };

      jest.spyOn(SessionModel, 'findOne').mockResolvedValue(mockSession);
      jest.spyOn(SessionModel, 'findById').mockResolvedValue(mockSession);
      jest.spyOn(UserModel, 'findById').mockResolvedValue(mockUser);

      const res = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Cookie: `voxera_refresh_token=${rawRefreshToken}`,
        },
        body: JSON.stringify({}),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.accessToken).toBeDefined();
      expect(res.headers.get('set-cookie')).toContain('voxera_refresh_token');
    });

    it('should trigger reuse detection and revoke token family if outdated token is used', async () => {
      const rawRefreshToken = 'old-stolen-token';
      const presentedHash = tokenService.hashToken(rawRefreshToken);
      const currentActiveHash = tokenService.hashToken('active-new-token');

      const mockSession: any = {
        _id: 'sess-reuse-1',
        userId: 'user-reuse-1',
        refreshTokenHash: currentActiveHash, // Hash in DB is already rotated
        tokenFamily: 'family-reuse-1',
        isValid: true,
        expiresAt: new Date(Date.now() + 1000000),
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(SessionModel, 'findOne').mockResolvedValue(mockSession);
      jest.spyOn(SessionModel, 'findById').mockResolvedValue(mockSession);
      const updateManySpy = jest.spyOn(SessionModel, 'updateMany').mockResolvedValue({} as any);
      jest.spyOn(UserModel, 'findById').mockResolvedValue({ _id: 'u1', status: 'active' } as any);

      const res = await fetch(`${baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refreshToken: rawRefreshToken }),
      });

      expect(res.status).toBe(401);
      const json = await res.json();
      expect(json.error.message).toContain('Refresh token reuse detected');
      expect(updateManySpy).toHaveBeenCalledWith(
        { tokenFamily: 'family-reuse-1' },
        { isValid: false }
      );
    });
  });

  // 4. PASSWORD RESET
  describe('Password Reset Flow', () => {
    it('POST /api/v1/auth/password/forgot should return generic success without revealing existence', async () => {
      jest.spyOn(UserModel, 'findOne').mockResolvedValue(null);

      const res = await fetch(`${baseUrl}/api/v1/auth/password/forgot`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'nonexistent@voxera.io' }),
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.message).toContain('If an account exists');
    });

    it('POST /api/v1/auth/password/reset should validate token, update password, and revoke sessions', async () => {
      const rawToken = 'valid-reset-token-12345';
      const tokenHash = tokenService.hashToken(rawToken);

      const mockTokenDoc: any = {
        userId: 'user-reset-1',
        tokenHash,
        usedAt: null,
        expiresAt: new Date(Date.now() + 3600000),
        save: jest.fn().mockResolvedValue(true),
      };
      const mockUser: any = {
        _id: 'user-reset-1',
        email: 'reset@voxera.io',
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(PasswordResetTokenModel, 'findOne').mockResolvedValue(mockTokenDoc);
      jest.spyOn(UserModel, 'findById').mockResolvedValue(mockUser);
      const revokeSpy = jest.spyOn(SessionModel, 'updateMany').mockResolvedValue({ modifiedCount: 3 } as any);

      const res = await fetch(`${baseUrl}/api/v1/auth/password/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: rawToken,
          newPassword: 'BrandNewPassword999!',
        }),
      });

      expect(res.status).toBe(200);
      expect(mockTokenDoc.usedAt).toBeDefined();
      expect(mockUser.passwordHash).toBeDefined();
      expect(revokeSpy).toHaveBeenCalledWith(
        { userId: 'user-reset-1', isValid: true },
        { isValid: false }
      );
    });

    it('POST /api/v1/auth/password/reset should reject expired or invalid tokens', async () => {
      jest.spyOn(PasswordResetTokenModel, 'findOne').mockResolvedValue(null);

      const res = await fetch(`${baseUrl}/api/v1/auth/password/reset`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          token: 'expired-or-invalid-token',
          newPassword: 'BrandNewPassword999!',
        }),
      });

      expect(res.status).toBe(401);
    });
  });

  // 5. EMAIL VERIFICATION
  describe('Email Verification Flow', () => {
    it('POST /api/v1/auth/email/verify should verify user email and mark token used', async () => {
      const rawToken = 'verify-token-12345';
      const tokenHash = tokenService.hashToken(rawToken);

      const mockTokenDoc: any = {
        userId: 'user-v-1',
        tokenHash,
        usedAt: null,
        expiresAt: new Date(Date.now() + 86400000),
        save: jest.fn().mockResolvedValue(true),
      };
      const mockUser: any = {
        _id: 'user-v-1',
        emailVerified: false,
        save: jest.fn().mockResolvedValue(true),
      };

      jest.spyOn(EmailVerificationTokenModel, 'findOne').mockResolvedValue(mockTokenDoc);
      jest.spyOn(UserModel, 'findById').mockResolvedValue(mockUser);

      const res = await fetch(`${baseUrl}/api/v1/auth/email/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: rawToken }),
      });

      expect(res.status).toBe(200);
      expect(mockUser.emailVerified).toBe(true);
      expect(mockTokenDoc.usedAt).toBeDefined();
    });
  });

  // 6. SESSIONS MANAGEMENT
  describe('Session Endpoints', () => {
    it('GET /api/v1/auth/sessions should return active sessions for authenticated user', async () => {
      const mockUser: any = {
        _id: 'user-sess-test',
        email: 'sess@voxera.io',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(mockUser);

      const accessToken = tokenService.generateAccessToken({
        userId: mockUser._id,
        email: mockUser.email,
        sessionId: 'sess-current-id',
      });

      const mockSessions: any[] = [
        {
          _id: 'sess-current-id',
          userId: mockUser._id,
          userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)',
          ipAddress: '127.0.0.1',
          deviceInfo: { browser: 'Chrome', os: 'macOS', device: 'Desktop' },
          isValid: true,
          lastActiveAt: new Date(),
          createdAt: new Date(),
        },
      ];

      jest.spyOn(SessionModel, 'find').mockReturnValue({
        sort: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(mockSessions),
        }),
      } as any);

      const res = await fetch(`${baseUrl}/api/v1/auth/sessions`, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data).toHaveLength(1);
      expect(json.data[0].isCurrent).toBe(true);
    });

    it('DELETE /api/v1/auth/sessions/:sessionId should revoke specific session', async () => {
      const mockUser: any = {
        _id: 'user-sess-test',
        email: 'sess@voxera.io',
        status: 'active',
      };
      jest.spyOn(UserModel, 'findById').mockResolvedValue(mockUser);
      jest.spyOn(SessionModel, 'findOneAndUpdate').mockResolvedValue({ _id: 'sess-to-revoke' } as any);

      const accessToken = tokenService.generateAccessToken({
        userId: mockUser._id,
        email: mockUser.email,
        sessionId: 'sess-current-id',
      });

      const res = await fetch(`${baseUrl}/api/v1/auth/sessions/sess-to-revoke`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${accessToken}` },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.success).toBe(true);
    });
  });

  // 7. GOOGLE OAUTH
  describe('Google OAuth Endpoints', () => {
    it('GET /api/v1/auth/google should generate auth URL with signed CSRF state', async () => {
      const res = await fetch(`${baseUrl}/api/v1/auth/google`, {
        headers: { Accept: 'application/json' },
      });

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.url).toContain('accounts.google.com');
      expect(json.data.url).toContain('state=');
    });

    it('GET /api/v1/auth/google/callback should exchange code, verify state, and link/create user', async () => {
      const validState = oAuthStateService.generateState('/app');

      jest.spyOn(googleOAuthProvider, 'exchangeCode').mockResolvedValue({
        accessToken: 'mock-google-access-token',
      });

      jest.spyOn(googleOAuthProvider, 'getUserProfile').mockResolvedValue({
        provider: 'google',
        providerAccountId: 'google-sub-123456',
        email: 'oauth.user@voxera.io',
        emailVerified: true,
        firstName: 'OAuth',
        lastName: 'User',
        avatar: 'https://avatar.google.com/pic',
        rawProfile: {},
      });

      jest.spyOn(AuthIdentityModel, 'findOne').mockResolvedValue(null);
      jest.spyOn(UserModel, 'findOne').mockResolvedValue(null);

      const mockCreatedUser: any = {
        _id: '507f1f77bcf86cd799439099',
        email: 'oauth.user@voxera.io',
        firstName: 'OAuth',
        lastName: 'User',
        status: 'active',
        platformRole: 'user',
        emailVerified: true,
        save: jest.fn().mockResolvedValue(true),
      };
      jest.spyOn(UserModel, 'create').mockResolvedValue(mockCreatedUser as any);
      jest.spyOn(AuthIdentityModel, 'create').mockResolvedValue({} as any);
      jest.spyOn(SessionModel, 'create').mockResolvedValue({
        _id: 'sess-oauth-1',
        userId: mockCreatedUser._id,
        isValid: true,
      } as any);

      const res = await fetch(
        `${baseUrl}/api/v1/auth/google/callback?code=mock-auth-code&state=${validState}`,
        {
          headers: { Accept: 'application/json' },
        }
      );

      expect(res.status).toBe(200);
      const json = await res.json();
      expect(json.data.user.email).toBe('oauth.user@voxera.io');
      expect(json.data.accessToken).toBeDefined();
    });
  });
});
