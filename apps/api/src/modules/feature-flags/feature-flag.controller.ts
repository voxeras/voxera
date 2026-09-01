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

  /**
   * GET /api/v1/admin/feature-flags
   */
  public list = async (_req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const flags = await featureFlagService.listFlags();
      this.ok(res, flags);
    } catch (err) {
      next(err);
    }
  };

  /**
   * POST /api/v1/admin/feature-flags
   */
  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const flag = await featureFlagService.createFlag(req.body);
      this.created(res, flag);
    } catch (err) {
      next(err);
    }
  };

  /**
   * PUT /api/v1/admin/feature-flags/:id
   */
  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const flag = await featureFlagService.updateFlag(req.params.id, req.body);
      this.ok(res, flag);
    } catch (err) {
      next(err);
    }
  };

  /**
   * DELETE /api/v1/admin/feature-flags/:id
   */
  public delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await featureFlagService.deleteFlag(req.params.id);
      this.ok(res, result);
    } catch (err) {
      next(err);
    }
  };
}
