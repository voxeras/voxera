import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { providerRegistry } from './provider-registry.service';
import { socialOAuthService } from './social-oauth.service';
import { socialAccountService } from './social-account.service';
import { TelegramProviderAdapter } from '@voxera/social';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { config } from '../../config';
import { authService } from '../auth/auth.service';
import {
  REFRESH_TOKEN_COOKIE_NAME,
  setRefreshTokenCookie,
} from '../auth/cookie.utils';

export class SocialController extends BaseController {
  /**
   * GET /api/v1/social/providers
   */
  async getProviders(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const providers = providerRegistry.getProvidersInfo();
      this.ok(res, providers);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/social/bluesky/client-metadata
   * Public document Bluesky fetches to identify this app.
   */
  async blueskyClientMetadata(req: Request, res: Response): Promise<void> {
    const proto = req.get('x-forwarded-proto') || req.protocol;
    const host = req.get('host');
    const origin = `${proto}://${host}`;
    const redirectUri = process.env.BLUESKY_REDIRECT_URI || `${origin}/api/v1/social/bluesky/callback`;
    const clientId = redirectUri.replace(/\/callback$/, '/client-metadata');
    res.json({
      client_id: clientId,
      client_name: 'Voxera',
      client_uri: config.appUrl,
      redirect_uris: [redirectUri],
      scope: 'atproto transition:generic',
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      application_type: 'web',
      token_endpoint_auth_method: 'none',
      dpop_bound_access_tokens: true,
    });
  }

  /**
   * POST /api/v1/social/telegram/connect
   */
  async connectTelegram(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { botToken, channel } = req.body as { botToken: string; channel: string };
      const adapter = providerRegistry.get('telegram') as TelegramProviderAdapter;
      const discovery = await adapter.connectBot(botToken, channel);
      const workspaceIds = req.tenantContext.workspaceId ? [req.tenantContext.workspaceId] : [];
      const session = await socialOAuthService.persistDiscovery({
        provider: 'telegram',
        userId: req.user.id,
        organizationId: req.tenantContext.organizationId,
        workspaceIds,
        discovery,
      });
      this.ok(res, session);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/social/:provider/connect
   */
  async connect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { provider } = req.params;
      const query = req.query as any;
      const body = (req.body || {}) as any;
      const workspaceIds = body.workspaceIds ?? query.workspaceIds;
      const scopes = body.scopes ?? query.scopes;
      const instance = body.instance ?? query.instance;
      const appReturn = body.appReturn ?? query.appReturn;
      const oauthContext: Record<string, string> = {};
      if (instance) oauthContext.instance = String(instance);
      if (appReturn === '1') oauthContext.appReturn = '1';

      const result = await socialOAuthService.getAuthorizationUrl(
        provider,
        req.user,
        req.tenantContext,
        workspaceIds ? (Array.isArray(workspaceIds) ? workspaceIds : [workspaceIds]) : undefined,
        scopes ? (Array.isArray(scopes) ? scopes : [scopes]) : undefined,
        Object.keys(oauthContext).length ? oauthContext : undefined
      );

      if (req.headers.accept?.includes('text/html') && result?.authorizationUrl) {
        return res.redirect(result.authorizationUrl);
      }

      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/social/:provider/callback
   */
  async callback(req: Request, res: Response, next: NextFunction): Promise<void> {
    const { provider } = req.params;
    const frontendUrl = config.appUrl;
    const isHtmlFlow =
      req.headers.accept?.includes('text/html') || !req.headers.accept?.includes('application/json');

    try {
      const query = req.query as {
        code?: string;
        state?: string;
        error?: string;
        error_description?: string;
        error_reason?: string;
      };

      if (query.error) {
        const cancelled = isOAuthCancelled(query.error, query.error_reason);
        const providerLabel = formatProviderLabel(provider);
        const message = cancelled
          ? `${providerLabel} connection was cancelled. No account was linked.`
          : query.error_description?.replace(/\+/g, ' ') ||
            `Could not connect ${providerLabel}. Please try again.`;
        const errorCode = cancelled ? 'SOCIAL_OAUTH_CANCELLED' : 'SOCIAL_OAUTH_FAILED';

        if (isHtmlFlow) {
          const params = new URLSearchParams({
            provider,
            errorCode,
            cancelled: cancelled ? '1' : '0',
            error: message,
          });
          return res.redirect(`${frontendUrl}/social?${params.toString()}`);
        }

        this.ok(res, { cancelled, provider, error: query.error, errorCode, message });
        return;
      }

      const { code, state } = query;
      if (!code || !state) {
        throw new BadRequestError('Authorization code and state are required');
      }

      const result = await socialOAuthService.handleCallback(provider, code, state);

      let accessTokenFragment = '';
      try {
        const refreshToken = req.cookies?.[REFRESH_TOKEN_COOKIE_NAME];
        if (refreshToken) {
          const session = await authService.refresh(refreshToken, {
            userAgent: req.headers['user-agent'] || '',
            ipAddress: req.ip || '',
          });
          setRefreshTokenCookie(res, session.refreshToken);
          accessTokenFragment = `#access_token=${encodeURIComponent(session.accessToken)}`;
        }
      } catch {
        // Returning from Google still succeeds even if session resume fails
      }

      if (isHtmlFlow) {
        if (result.appReturn) {
          return res.redirect(
            `voxera://connect?connectionSessionId=${result.sessionId}&provider=${provider}`
          );
        }
        return res.redirect(
          `${frontendUrl}/social?connectionSessionId=${result.sessionId}&provider=${provider}${accessTokenFragment}`
        );
      }

      this.ok(res, result);
    } catch (error: any) {
      if (isHtmlFlow) {
        const errorMsg =
          error?.message ||
          `Failed to link ${provider} account. Please verify credentials and try again.`;
        const errorCode = error?.code || 'SOCIAL_OAUTH_FAILED';
        return res.redirect(
          `${frontendUrl}/social?error=${encodeURIComponent(errorMsg)}&errorCode=${encodeURIComponent(
            errorCode
          )}&provider=${provider}`
        );
      }
      next(error);
    }
  }

  /**
   * GET /api/v1/social/connection-sessions/:sessionId
   */
  async getSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { sessionId } = req.params;
      const session = await socialOAuthService.getSessionById(
        sessionId,
        req.tenantContext.organizationId
      );
      this.ok(res, session);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/social/connection-sessions/:sessionId/confirm
   */
  async confirmSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { sessionId } = req.params;
      const confirmedAccounts = await socialAccountService.confirmConnectionSession(
        sessionId,
        req.user,
        req.tenantContext,
        req.body
      );
      this.ok(res, confirmedAccounts);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/social/accounts
   */
  async listAccounts(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const accounts = await socialAccountService.listAccounts(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId
      );
      this.ok(res, accounts);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/social/accounts/:socialAccountId
   */
  async getAccount(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { socialAccountId } = req.params;
      const account = await socialAccountService.getAccountById(
        req.tenantContext.organizationId,
        socialAccountId
      );
      this.ok(res, account);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/social/accounts/:socialAccountId/connections
   */
  async getConnections(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { socialAccountId } = req.params;
      const connections = await socialAccountService.getAccountConnections(
        req.tenantContext.organizationId,
        socialAccountId
      );
      this.ok(res, connections);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/social/accounts/:socialAccountId/workspaces
   */
  async assignWorkspace(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { socialAccountId } = req.params;
      const { workspaceId } = req.body;
      const connection = await socialAccountService.assignWorkspace(
        req.tenantContext.organizationId,
        socialAccountId,
        workspaceId,
        req.user
      );
      this.ok(res, connection);
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/v1/social/accounts/:socialAccountId/workspaces/:workspaceId
   */
  async removeWorkspace(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { socialAccountId, workspaceId } = req.params;
      await socialAccountService.removeWorkspaceAssignment(
        req.tenantContext.organizationId,
        socialAccountId,
        workspaceId,
        req.user
      );
      this.ok(res, { message: 'Workspace connection removed' });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/social/accounts/:socialAccountId/disconnect
   */
  async disconnect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { socialAccountId } = req.params;
      await socialAccountService.disconnectAccount(
        req.tenantContext.organizationId,
        socialAccountId,
        req.user
      );
      this.ok(res, { message: 'Account successfully disconnected from organization' });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/social/accounts/:socialAccountId/validate
   */
  async validate(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const { socialAccountId } = req.params;
      const result = await socialAccountService.validateAccountCredentials(
        req.tenantContext.organizationId,
        socialAccountId
      );
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/social/refresh-meta
   */
  async refreshMeta(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const result = await socialAccountService.refreshMetaDiscovery(req.user, req.tenantContext);
      this.ok(res, result);
    } catch (error) {
      next(error);
    }
  }
}

export const socialController = new SocialController();

function isOAuthCancelled(error?: string, errorReason?: string): boolean {
  const value = `${error || ''} ${errorReason || ''}`.toLowerCase();
  return (
    value.includes('access_denied') ||
    value.includes('user_denied') ||
    value.includes('user_cancelled') ||
    value.includes('cancelled') ||
    value.includes('canceled')
  );
}

function formatProviderLabel(provider: string): string {
  if (!provider) return 'Social';
  if (provider.toLowerCase() === 'x') return 'X';
  return provider.charAt(0).toUpperCase() + provider.slice(1);
}
