import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { advocacyService } from './advocacy.service';

export class AdvocacyController extends BaseController {
  public listPacks = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await advocacyService.listPacks(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || ''
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public createPack = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await advocacyService.createPack(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id,
        req.body
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public listAccounts = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await advocacyService.listAccounts(req.tenantContext.organizationId, req.user.id);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public bindAccount = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await advocacyService.bindAccount(
        req.tenantContext.organizationId,
        req.user.id,
        req.params.accountId,
        req.body.purpose === 'workspace' ? 'workspace' : 'advocacy'
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public share = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await advocacyService.share(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || '',
        req.user.id,
        req.tenantContext,
        req.body
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public leaderboard = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const data = await advocacyService.leaderboard(
        req.tenantContext.organizationId,
        req.tenantContext.workspaceId || ''
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
