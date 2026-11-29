import { Request, Response, NextFunction } from 'express';
import { entitlementService, type PlanFeature } from './entitlement.service';

export function requirePlanFeature(feature: PlanFeature, options?: { write?: boolean }) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.tenantContext?.organizationId;
      if (!organizationId) {
        next();
        return;
      }
      const entitlement = await entitlementService.assertFeature(organizationId, feature);
      if (options?.write) {
        entitlementService.assertWritable(entitlement);
      }
      next();
    } catch (err) {
      next(err);
    }
  };
}
