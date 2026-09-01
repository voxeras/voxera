import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { AuditService } from './audit.service';

export class AuditController extends BaseController {
  constructor(private readonly auditService: AuditService = new AuditService()) {
    super();
  }

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const data = await this.auditService.listLogs(organizationId, req.query as any);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
