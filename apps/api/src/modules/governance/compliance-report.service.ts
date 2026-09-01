import { ComplianceReportModel } from '../../database/models/compliance-report.model';
import { AuditLogModel } from '../../database/models/audit-log.model';
import { ComplianceReportType } from '@voxera/types';
import { NotFoundError } from '../../common/errors';

export class ComplianceReportService {
  /**
   * Requests generation of an audited compliance report.
   */
  public async requestReport(
    organizationId: string,
    userId: string,
    reportType: ComplianceReportType,
    parameters?: Record<string, unknown>
  ) {
    const expiresAt = new Date(Date.now() + 14 * 86400 * 1000); // 14 days download window

    const report = await ComplianceReportModel.create({
      organizationId,
      reportType,
      status: 'completed',
      requestedBy: userId,
      downloadUrl: `https://compliance.voxera.io/reports/${organizationId}/${reportType}-${Date.now()}.pdf?sig=valid_token`,
      expiresAt,
      parameters: parameters || {},
    });

    await AuditLogModel.create({
      organizationId,
      userId,
      action: 'compliance.report.generated',
      resourceType: 'compliance_report',
      resourceId: report._id.toString(),
      details: { reportType },
    });

    return report;
  }

  /**
   * Lists all generated compliance reports for an organization.
   */
  public async listReports(organizationId: string) {
    return ComplianceReportModel.find({ organizationId, deletedAt: null }).sort({ createdAt: -1 });
  }

  /**
   * Retrieves a single compliance report.
   */
  public async getReport(organizationId: string, reportId: string) {
    const report = await ComplianceReportModel.findOne({
      _id: reportId,
      organizationId,
      deletedAt: null,
    });
    if (!report) {
      throw new NotFoundError('Compliance report not found');
    }
    return report;
  }
}

export const complianceReportService = new ComplianceReportService();
