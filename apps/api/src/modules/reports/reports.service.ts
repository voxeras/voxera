import { ReportModel } from '@voxera/db/models/report.model';
import { ReportScheduleModel } from '@voxera/db/models/report-schedule.model';
import { NotFoundError } from '../../common/errors';
import { listCampaignPosts } from '../campaigns/campaign.service';

export class ReportsService {
  public async listReports(organizationId: string, workspaceId: string) {
    const reports = await ReportModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    return reports.map((r) => ({
      id: r._id.toString(),
      title: r.title,
      description: r.description,
      templateType: r.templateType,
      dateRange: r.dateRange,
      campaignId: r.campaignId || null,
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
      campaignId: report.campaignId || null,
      sections: report.sections,
      posts: await listCampaignPosts(report.campaignId),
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
      campaignId: report.campaignId || null,
      sections: report.sections,
      createdAt: report.createdAt.toISOString(),
    };
  }

  public async updateReport(organizationId: string, reportId: string, updates: any) {
    const report = await ReportModel.findOneAndUpdate(
      { _id: reportId, organizationId, deletedAt: null },
      { $set: updates },
      { returnDocument: 'after' }
    );

    if (!report) throw new NotFoundError('Report not found');
    return {
      id: report._id.toString(),
      title: report.title,
      description: report.description,
      templateType: report.templateType,
      dateRange: report.dateRange,
      campaignId: report.campaignId || null,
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
      { upsert: true, returnDocument: 'after' }
    );
    return { success: true };
  }
}
