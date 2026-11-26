import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { privacyService } from './privacy.service';

export class PrivacyController extends BaseController {
  public requestExport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const data = await privacyService.requestDataExport(req.user.id, req.tenantContext.organizationId);
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getExport = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const data = await privacyService.getExportStatus(req.user.id, req.params.exportId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public requestDeletion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');

      const data = await privacyService.requestAccountDeletion(
        req.user.id,
        req.tenantContext.organizationId,
        req.body?.reason
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getPendingDeletion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      this.ok(res, await privacyService.getPendingDeletion(req.user.id));
    } catch (err) {
      next(err);
    }
  };

  public cancelDeletion = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      const data = await privacyService.cancelDeletionRequest(req.user.id, req.params.requestId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
