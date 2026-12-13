import { AnalyticsDashboardModel } from '@voxera/db/models/analytics-dashboard.model';
import { NotFoundError } from '../../common/errors';

export class AnalyticsDashboardService {
  public async createDashboard(
    organizationId: string,
    userId: string,
    data: {
      name: string;
      description?: string;
      workspaceId?: string;
      layout?: any[];
      widgets?: any[];
      visibility?: 'private' | 'workspace' | 'organization';
    }
  ) {
    const dashboard = await AnalyticsDashboardModel.create({
      organizationId,
      workspaceId: data.workspaceId,
      name: data.name,
      description: data.description,
      layout: data.layout || [],
      widgets: data.widgets || [],
      visibility: data.visibility || 'workspace',
      createdBy: userId,
    });

    return dashboard;
  }

  public async listDashboards(organizationId: string, workspaceId?: string) {
    const query: any = { organizationId, deletedAt: null };
    if (workspaceId) {
      query.$or = [{ workspaceId }, { visibility: 'organization' }];
    }
    return AnalyticsDashboardModel.find(query).sort({ createdAt: -1 });
  }

  public async getDashboard(organizationId: string, dashboardId: string) {
    const dashboard = await AnalyticsDashboardModel.findOne({
      _id: dashboardId,
      organizationId,
      deletedAt: null,
    });
    if (!dashboard) {
      throw new NotFoundError('Dashboard not found');
    }
    return dashboard;
  }

  public async updateDashboard(organizationId: string, dashboardId: string, data: any) {
    const dashboard = await AnalyticsDashboardModel.findOneAndUpdate(
      { _id: dashboardId, organizationId, deletedAt: null },
      { $set: data },
      { returnDocument: 'after' }
    );
    if (!dashboard) {
      throw new NotFoundError('Dashboard not found');
    }
    return dashboard;
  }

  public async deleteDashboard(organizationId: string, dashboardId: string) {
    const dashboard = await AnalyticsDashboardModel.findOneAndUpdate(
      { _id: dashboardId, organizationId, deletedAt: null },
      { deletedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!dashboard) {
      throw new NotFoundError('Dashboard not found');
    }
    return { success: true };
  }
}

export const analyticsDashboardService = new AnalyticsDashboardService();
