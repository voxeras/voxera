import { Request, Response, NextFunction } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { UnauthorizedError } from '../../common/errors/unauthorized-error';
import { ReportsService } from './reports.service';

export class ReportsController extends BaseController {
  constructor(private readonly reportsService: ReportsService = new ReportsService()) {
    super();
  }

  public list = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.reportsService.listReports(organizationId, workspaceId || '');
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public getById = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { reportId } = req.params;
      const data = await this.reportsService.getReportById(organizationId, reportId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public create = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.user) throw new UnauthorizedError('Authentication required');
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const data = await this.reportsService.createReport(
        organizationId,
        workspaceId || '',
        req.user.id,
        req.body
      );
      this.created(res, data);
    } catch (err) {
      next(err);
    }
  };

  public update = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { reportId } = req.params;
      const data = await this.reportsService.updateReport(organizationId, reportId, req.body);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public delete = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId } = req.tenantContext;
      const { reportId } = req.params;
      const data = await this.reportsService.deleteReport(organizationId, reportId);
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };

  public updateSchedule = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.tenantContext) throw new UnauthorizedError('Tenant context required');
      const { organizationId, workspaceId } = req.tenantContext;
      const { reportId } = req.params;
      const data = await this.reportsService.updateSchedule(
        organizationId,
        workspaceId || '',
        reportId,
        req.body
      );
      this.ok(res, data);
    } catch (err) {
      next(err);
    }
  };
}
