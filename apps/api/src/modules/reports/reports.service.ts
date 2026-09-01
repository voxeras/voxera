import { ReportModel } from '../../database/models/report.model';
import { ReportScheduleModel } from '../../database/models/report-schedule.model';
import { NotFoundError } from '../../common/errors';

export class ReportsService {
  public async listReports(organizationId: string, workspaceId: string) {
    let reports = await ReportModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    if (reports.length === 0) {
      const created = await ReportModel.create({
        organizationId,
        workspaceId,
        title: 'Executive Monthly Social Review',
        description: 'Comprehensive KPI breakdown of brand impressions, net audience acquisition, and engagement velocity.',
        templateType: 'executive',
        dateRange: '30d',
        sections: [
          {
            id: 'sec-1',
            title: 'Executive KPIs',
            description: 'Core brand growth metrics',
            blocks: [
              {
                id: 'blk-1',
                type: 'metric',
                title: 'Total Audience Reach',
                config: { metric: 'totalReach', change: '+12.4%' },
              },
              {
                id: 'blk-2',
                type: 'chart',
                title: 'Weekly Engagement Trajectory',
                config: { chartType: 'line' },
              },
            ],
          },
        ],
        createdBy: 'system',
      });
      reports = [created];
    }

    return reports.map((r) => ({
      id: r._id.toString(),
      title: r.title,
      description: r.description,
      templateType: r.templateType,
      dateRange: r.dateRange,
      sections: r.sections,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  public async getReportById(organizationId: string, reportId: string) {
    const report = await ReportModel.findOne({
      _id: reportId,
      organizationId,
      deletedAt: null,
    });

    if (!report) throw new NotFoundError('Report not found');

    return {
      id: report._id.toString(),
      title: report.title,
      description: report.description,
      templateType: report.templateType,
      dateRange: report.dateRange,
      sections: report.sections,
      createdAt: report.createdAt.toISOString(),
    };
  }

  public async createReport(
    organizationId: string,
    workspaceId: string,
    userId: string,
    data: any
  ) {
    const report = await ReportModel.create({
      ...data,
      organizationId,
      workspaceId,
      createdBy: userId,
    });

    return {
      id: report._id.toString(),
      title: report.title,
      description: report.description,
      templateType: report.templateType,
      dateRange: report.dateRange,
      sections: report.sections,
      createdAt: report.createdAt.toISOString(),
    };
  }

  public async updateReport(organizationId: string, reportId: string, updates: any) {
    const report = await ReportModel.findOneAndUpdate(
      { _id: reportId, organizationId, deletedAt: null },
      { $set: updates },
      { new: true }
    );

    if (!report) throw new NotFoundError('Report not found');
    return {
      id: report._id.toString(),
      title: report.title,
      description: report.description,
      templateType: report.templateType,
      dateRange: report.dateRange,
      sections: report.sections,
      createdAt: report.createdAt.toISOString(),
    };
  }

  public async deleteReport(organizationId: string, reportId: string) {
    await ReportModel.updateOne(
      { _id: reportId, organizationId },
      { $set: { deletedAt: new Date() } }
    );
    return { success: true };
  }

  public async updateSchedule(
    organizationId: string,
    workspaceId: string,
    reportId: string,
    scheduleData: any
  ) {
    await ReportScheduleModel.findOneAndUpdate(
      { organizationId, reportId },
      { $set: { ...scheduleData, workspaceId, reportId } },
      { upsert: true, new: true }
    );
    return { success: true };
  }
}
