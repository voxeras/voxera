import { Router, Request, Response, NextFunction } from 'express';
import { socialController } from './social.controller';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import {
  telegramConnectSchema,
  socialProviderParamSchema,
  socialAccountIdParamSchema,
  connectionSessionIdParamSchema,
  connectSocialQuerySchema,
  socialCallbackQuerySchema,
  confirmConnectionSessionSchema,
  assignWorkspaceAccountSchema,
} from '@voxera/validation';

const router = Router();

// GET /api/v1/social/providers — Metadata for enabled providers
router.get(
  '/providers',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => socialController.getProviders(req, res, next)
);

// POST /api/v1/social/refresh-meta — Re-discover Facebook Pages and linked Instagram
router.post(
  '/refresh-meta',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  (req: Request, res: Response, next: NextFunction) => socialController.refreshMeta(req, res, next)
);

router.get('/bluesky/client-metadata', (req: Request, res: Response) => socialController.blueskyClientMetadata(req, res));

router.post(
  '/telegram/connect',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  validate(telegramConnectSchema),
  (req: Request, res: Response, next: NextFunction) => socialController.connectTelegram(req, res, next)
);

// GET /api/v1/social/:provider/connect — Initialize OAuth flow
router.get(
  '/:provider/connect',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  validate(socialProviderParamSchema, 'params'),
  validate(connectSocialQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => socialController.connect(req, res, next)
);

// POST /api/v1/social/:provider/connect — Initialize OAuth flow (POST alias, BUG-003 FIX)
router.post(
  '/:provider/connect',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  validate(socialProviderParamSchema, 'params'),
  validate(connectSocialQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => socialController.connect(req, res, next)
);

// GET /api/v1/social/connect/:provider — Initialize OAuth flow (alias)
router.get(
  '/connect/:provider',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  validate(socialProviderParamSchema, 'params'),
  validate(connectSocialQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => socialController.connect(req, res, next)
);

// POST /api/v1/social/connect/:provider — Initialize OAuth flow (POST alias, BUG-003 FIX)
router.post(
  '/connect/:provider',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  validate(socialProviderParamSchema, 'params'),
  validate(connectSocialQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => socialController.connect(req, res, next)
);

// GET /api/v1/social/:provider/callback — Handle OAuth redirect callback
router.get(
  '/:provider/callback',
  validate(socialProviderParamSchema, 'params'),
  validate(socialCallbackQuerySchema, 'query'),
  (req: Request, res: Response, next: NextFunction) => socialController.callback(req, res, next)
);

// GET /api/v1/social/connection-sessions/:sessionId — Retrieve discovered accounts
router.get(
  '/connection-sessions/:sessionId',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  validate(connectionSessionIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.getSession(req, res, next)
);

// POST /api/v1/social/connection-sessions/:sessionId/confirm — Confirm selected accounts
router.post(
  '/connection-sessions/:sessionId/confirm',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:connect'),
  validate(connectionSessionIdParamSchema, 'params'),
  validate(confirmConnectionSessionSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => socialController.confirmSession(req, res, next)
);

// GET /api/v1/social/accounts — List accounts
router.get(
  '/accounts',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:read'),
  (req: Request, res: Response, next: NextFunction) => socialController.listAccounts(req, res, next)
);

// GET /api/v1/social/accounts/:socialAccountId — Get single account
router.get(
  '/accounts/:socialAccountId',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:read'),
  validate(socialAccountIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.getAccount(req, res, next)
);

// GET /api/v1/social/accounts/:socialAccountId/connections — List workspace connections
router.get(
  '/accounts/:socialAccountId/connections',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:read'),
  validate(socialAccountIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.getConnections(req, res, next)
);

// POST /api/v1/social/accounts/:socialAccountId/workspaces — Assign to additional workspace
router.post(
  '/accounts/:socialAccountId/workspaces',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:assign'),
  validate(socialAccountIdParamSchema, 'params'),
  validate(assignWorkspaceAccountSchema, 'body'),
  (req: Request, res: Response, next: NextFunction) => socialController.assignWorkspace(req, res, next)
);

// DELETE /api/v1/social/accounts/:socialAccountId/workspaces/:workspaceId — Remove workspace assignment
router.delete(
  '/accounts/:socialAccountId/workspaces/:workspaceId',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:disconnect'),
  validate(socialAccountIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.removeWorkspace(req, res, next)
);

// DELETE /api/v1/social/accounts/:socialAccountId — Disconnect account (alias)
router.delete(
  '/accounts/:socialAccountId',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:disconnect'),
  validate(socialAccountIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.disconnect(req, res, next)
);

// POST /api/v1/social/accounts/:socialAccountId/connections/:workspaceId — Connect workspace alias
router.post(
  '/accounts/:socialAccountId/connections/:workspaceId',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:assign'),
  (req: Request, res: Response, next: NextFunction) => {
    req.body = { workspaceId: req.params.workspaceId };
    socialController.assignWorkspace(req, res, next);
  }
);

// DELETE /api/v1/social/accounts/:socialAccountId/connections/:workspaceId — Remove workspace assignment
router.delete(
  '/accounts/:socialAccountId/connections/:workspaceId',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:disconnect'),
  validate(socialAccountIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.removeWorkspace(req, res, next)
);

// POST /api/v1/social/accounts/:socialAccountId/disconnect — Disconnect account organization-wide
router.post(
  '/accounts/:socialAccountId/disconnect',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:disconnect'),
  validate(socialAccountIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.disconnect(req, res, next)
);

// POST /api/v1/social/accounts/:socialAccountId/validate — Validate live credentials
router.post(
  '/accounts/:socialAccountId/validate',
  authenticate,
  resolveTenantContext,
  requirePermission('social_accounts:manage_credentials'),
  validate(socialAccountIdParamSchema, 'params'),
  (req: Request, res: Response, next: NextFunction) => socialController.validate(req, res, next)
);

export const socialRoutes: Router = router;
