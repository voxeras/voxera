import { Request, Response } from 'express';
import { BaseController } from '../../common/base/base-controller';
import { customMetricService } from './custom-metric.service';
import { analyticsDashboardService } from './analytics-dashboard.service';
import { anomalyDetectionService } from './anomaly-detection.service';
import { competitorIntelligenceService } from './competitor-intelligence.service';

export class ExtendedAnalyticsController extends BaseController {
  // --- Dashboards ---
  public listDashboards = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const wsId = req.query.workspaceId as string | undefined;
    const dashboards = await analyticsDashboardService.listDashboards(orgId, wsId);
    this.ok(res, dashboards);
  };

  public createDashboard = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const dashboard = await analyticsDashboardService.createDashboard(orgId, userId, req.body);
    this.created(res, dashboard);
  };

  public getDashboard = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { dashboardId } = req.params;
    const dashboard = await analyticsDashboardService.getDashboard(orgId, dashboardId);
    this.ok(res, dashboard);
  };

  public updateDashboard = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { dashboardId } = req.params;
    const updated = await analyticsDashboardService.updateDashboard(orgId, dashboardId, req.body);
    this.ok(res, updated);
  };

  public deleteDashboard = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { dashboardId } = req.params;
    const result = await analyticsDashboardService.deleteDashboard(orgId, dashboardId);
    this.ok(res, result);
  };

  // --- Custom Metrics ---
  public listCustomMetrics = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const metrics = await customMetricService.listMetrics(orgId);
    this.ok(res, metrics);
  };

  public createCustomMetric = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const metric = await customMetricService.createMetric(orgId, userId, req.body);
    this.created(res, metric);
  };

  public deleteCustomMetric = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { metricId } = req.params;
    const result = await customMetricService.deleteMetric(orgId, metricId);
    this.ok(res, result);
  };

  // --- Anomalies ---
  public listAnomalies = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const status = req.query.status as any;
    const anomalies = await anomalyDetectionService.listAnomalies(orgId, status);
    this.ok(res, anomalies);
  };

  public updateAnomalyStatus = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const { anomalyId } = req.params;
    const { status } = req.body;
    const updated = await anomalyDetectionService.updateAnomalyStatus(orgId, anomalyId, status, userId);
    this.ok(res, updated);
  };

  // --- Benchmarks & Competitors ---
  public listCompetitors = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const competitors = await competitorIntelligenceService.listCompetitors(orgId);
    this.ok(res, competitors);
  };

  public addCompetitor = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const competitor = await competitorIntelligenceService.addCompetitor(orgId, userId, req.body);
    this.created(res, competitor);
  };

  public deleteCompetitor = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const { competitorId } = req.params;
    const result = await competitorIntelligenceService.deleteCompetitor(orgId, competitorId);
    this.ok(res, result);
  };

  public getBenchmarks = async (req: Request, res: Response): Promise<void> => {
    const orgId = req.tenantContext!.organizationId;
    const benchmarks = await competitorIntelligenceService.getBenchmarks(orgId);
    this.ok(res, benchmarks);
  };
}

export const extendedAnalyticsController = new ExtendedAnalyticsController();
