import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { featureFlagService } from './feature-flag.service';

export class FeatureFlagController extends BaseController {
  /**
   * GET /api/v1/feature-flags
   * Returns evaluated flags for the current user and tenant context.
   */
  public getFlags = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const flags = await featureFlagService.resolveFlags({
        userId: req.user?.id,
        organizationId: req.tenantContext?.organizationId,
        workspaceId: req.tenantContext?.workspaceId || undefined,
      });
      this.ok(res, flags);
    } catch (err) {
      next(err);
    }
  };

}
