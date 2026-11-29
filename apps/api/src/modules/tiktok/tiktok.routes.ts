import { Router, type Request, type Response, type NextFunction } from 'express';
import { TikTokProviderAdapter } from '@voxera/social';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { loadStudioSession } from '../social/studio-session';
import { providerRegistry } from '../social/provider-registry.service';
import { BadRequestError } from '../../common/errors';

const router: Router = Router();
router.use(authenticate);
router.use(resolveTenantContext);

/**
 * Creator details Compose must show before posting to TikTok: nickname and avatar,
 * the privacy levels this creator may use, and which interactions they've disabled.
 */
router.get('/:accountId/creator-info', requirePermission('social_accounts:read'), async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { credentials } = await loadStudioSession({
      organizationId: req.tenantContext!.organizationId,
      accountId: req.params.accountId!,
      provider: 'tiktok',
      missingMessage: 'TikTok credentials are missing. Reconnect the account.',
    });
    const adapter = providerRegistry.get('tiktok') as unknown as TikTokProviderAdapter;
    try {
      res.json({ success: true, data: await adapter.queryCreatorInfo(credentials) });
    } catch (err) {
      throw new BadRequestError(err instanceof Error ? err.message : 'Could not load TikTok creator info');
    }
  } catch (err) {
    next(err);
  }
});

export const tiktokRoutes = router;
