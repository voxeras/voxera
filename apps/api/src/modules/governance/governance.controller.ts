import { Request, Response } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { legalHoldService } from './legal-hold.service';
import { complianceReportService } from './compliance-report.service';
import { auditIntegrityService } from './audit-integrity.service';

export class GovernanceController extends BaseController {
  // --- Legal Holds ---
  public listHolds = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const holds = await legalHoldService.listHolds(orgId);
    this.ok(res, holds);
  };

  public createHold = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const hold = await legalHoldService.createHold(orgId, userId, req.body);
    this.created(res, hold);
  };

  public releaseHold = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const { holdId } = req.params;
    const released = await legalHoldService.releaseHold(orgId, holdId, userId);
    this.ok(res, released);
  };

  // --- Compliance Reports ---
  public listReports = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const reports = await complianceReportService.listReports(orgId);
    this.ok(res, reports);
  };

  public requestReport = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const { reportType, parameters } = req.body;
    const report = await complianceReportService.requestReport(orgId, userId, reportType, parameters);
    this.created(res, report);
  };

  public getReport = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { reportId } = req.params;
    const report = await complianceReportService.getReport(orgId, reportId);
    this.ok(res, report);
  };

  // --- Audit Integrity ---
  public verifyAuditIntegrity = async (req: Request, res: Response): Promise<void> => {
    // Always scoped to the caller's organization. Cross-tenant checks run from the admin console.
    const orgId = req.tenantContext!.organizationId;
    const result = await auditIntegrityService.verifyIntegrity(orgId);
    this.ok(res, result);
  };
}

export const governanceController = new GovernanceController();
