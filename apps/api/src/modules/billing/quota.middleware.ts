import { Request, Response, NextFunction } from 'express';
import { QuotaUsageModel } from '../../database/models/quota-usage.model';
import { ForbiddenError } from '../../common/errors/forbidden-error';

export function requireQuota(quotaType: 'ai_credits' | 'storage' | 'publications') {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const organizationId = req.tenantContext?.organizationId;
      if (!organizationId) {
        return next();
      }

      const currentMonth = new Date().toISOString().slice(0, 7);
      const quota = await QuotaUsageModel.findOne({ organizationId, periodMonth: currentMonth });

      if (quota) {
        if (quotaType === 'ai_credits' && quota.aiCreditsUsed >= quota.aiCreditsLimit) {
          throw new ForbiddenError('Monthly AI credit quota limit reached. Please upgrade.');
        }
        if (quotaType === 'storage' && quota.storageUsedBytes >= quota.storageLimitBytes) {
          throw new ForbiddenError('Storage quota limit reached. Please upgrade.');
        }
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}
