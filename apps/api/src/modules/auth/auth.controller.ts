import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { authService, AuthService } from './auth.service';
import { sessionService, ISessionService } from './session.service';
import {
  setRefreshTokenCookie,
  clearRefreshTokenCookie,
  wantsRefreshTokenInBody,
  REFRESH_TOKEN_COOKIE_NAME,
} from './cookie.utils';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { config } from '../../config/index';

export class AuthController extends BaseController {
  constructor(
    private readonly auth: AuthService = authService,
    private readonly sessions: ISessionService = sessionService
  ) {
    super();
  }

  private extractClientMeta(req: Request) {
    return {
      userAgent: req.headers['user-agent'] || '',
      ipAddress: req.ip || (req.socket.remoteAddress as string) || '',
    };
  }

  async register(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.auth.register(req.body, this.extractClientMeta(req));
      setRefreshTokenCookie(res, result.refreshToken);

      this.created(res, {
        user: result.user,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        ...(wantsRefreshTokenInBody(req) ? { refreshToken: result.refreshToken } : {}),
      });
    } catch (error) {
      next(error);
    }
  }

  async login(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.auth.login(req.body, this.extractClientMeta(req));
      setRefreshTokenCookie(res, result.refreshToken);

      this.ok(res, {
        user: result.user,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        ...(wantsRefreshTokenInBody(req) ? { refreshToken: result.refreshToken } : {}),
      });
    } catch (error) {
      next(error);
    }
  }

  async logout(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken =
        req.cookies?.[REFRESH_TOKEN_COOKIE_NAME] || req.body?.refreshToken;

      if (req.sessionId && req.user) {
        await this.auth.logout(req.sessionId, req.user.id);
      } else if (refreshToken) {
        try {
          await this.auth.logoutByRefreshToken(refreshToken);
        } catch {
          // Ignore if session not found or already deleted
        }
      }
      clearRefreshTokenCookie(res);

      this.ok(res, { message: 'Logged out successfully' });
    } catch (error) {
      clearRefreshTokenCookie(res);
      next(error);
    }
  }

  async me(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      this.ok(res, { user: req.user });
    } catch (error) {
      next(error);
    }
  }

  async updatePreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const user = await this.auth.updatePreferences(req.user.id, req.body);
      this.ok(res, { user });
    } catch (error) {
      next(error);
    }
  }

  async refresh(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const refreshToken =
        req.cookies?.[REFRESH_TOKEN_COOKIE_NAME] || req.body?.refreshToken;

      if (!refreshToken) {
        throw new UnauthorizedError('No refresh token provided');
      }

      const result = await this.auth.refresh(refreshToken, this.extractClientMeta(req));
      setRefreshTokenCookie(res, result.refreshToken);

      this.ok(res, {
        user: result.user,
        accessToken: result.accessToken,
        expiresIn: result.expiresIn,
        ...(wantsRefreshTokenInBody(req) ? { refreshToken: result.refreshToken } : {}),
      });
    } catch (error) {
      clearRefreshTokenCookie(res);
      next(error);
    }
  }

  async forgotPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.auth.forgotPassword(req.body.email);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async resetPassword(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.auth.resetPassword(req.body);
      clearRefreshTokenCookie(res);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async verifyEmail(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const token = req.body?.token || (req.query?.token as string);
      if (!token) {
        throw new UnauthorizedError('Verification token is required');
      }
      const result = await this.auth.verifyEmail(token);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async resendVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.auth.resendVerification(req.body.email);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async getSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const sessions = await this.sessions.getUserActiveSessions(req.user.id, req.sessionId);
      this.ok(res, sessions);
    } catch (error) {
      next(error);
    }
  }

  async revokeSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const { sessionId } = req.params;
      const revoked = await this.sessions.revokeSession(sessionId, req.user.id);

      if (sessionId === req.sessionId) {
        clearRefreshTokenCookie(res);
      }

      this.ok(res, { success: revoked, message: 'Session revoked' });
    } catch (error) {
      next(error);
    }
  }

  async revokeAllSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      // If ?other=true is passed, keep current session; else revoke all
      const keepCurrent = req.query.other === 'true' || req.query.other === '1';
      const count = await this.sessions.revokeAllUserSessions(
        req.user.id,
        keepCurrent ? req.sessionId : undefined
      );

      if (!keepCurrent) {
        clearRefreshTokenCookie(res);
      }

      this.ok(res, {
        revokedCount: count,
        message: keepCurrent ? 'All other sessions have been revoked' : 'All sessions revoked',
      });
    } catch (error) {
      next(error);
    }
  }

  getGoogleAuthUrl(req: Request, res: Response, next: NextFunction): void {
    try {
      const redirectUri = `${config.corsOrigin}/api/v1/auth/google/callback`;
      const returnUrl = req.query.returnUrl as string | undefined;
      const url = this.auth.getGoogleAuthUrl(redirectUri, returnUrl);

      if (req.headers.accept?.includes('application/json')) {
        this.ok(res, { url });
      } else {
        res.redirect(url);
      }
    } catch (error) {
      next(error);
    }
  }

  async handleGoogleCallback(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const code = req.query.code as string;
      const state = req.query.state as string;
      const redirectUri = `${config.corsOrigin}/api/v1/auth/google/callback`;

      if (!code || !state) {
        throw new UnauthorizedError('Missing OAuth code or state parameter');
      }

      const result = await this.auth.handleGoogleCallback(
        code,
        state,
        redirectUri,
        this.extractClientMeta(req)
      );

      setRefreshTokenCookie(res, result.refreshToken);

      if (req.headers.accept?.includes('application/json')) {
        this.ok(res, {
          user: result.user,
          accessToken: result.accessToken,
          expiresIn: result.expiresIn,
        });
      } else {
        res.redirect(`${config.appUrl}/auth/callback`);
      }
    } catch (error) {
      next(error);
    }
  }

  async updateOnboarding(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const result = await this.auth.updateOnboarding(req.user.id, req.body);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async completeOnboarding(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const result = await this.auth.completeOnboarding(req.user.id);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  async updateChecklist(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const result = await this.auth.updateChecklist(req.user.id, req.body);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
