import { AnalyticsAnomalyModel } from '@voxera/db/models/analytics-anomaly.model';
import { AnomalySeverity, AnomalyStatus } from '@voxera/types';
import { NotFoundError } from '../../common/errors';

export class AnomalyDetectionService {
  /**
   * Calculates mean and standard deviation for a numeric series.
   */
  public static calculateStats(values: number[]): { mean: number; stdDev: number } {
    if (values.length === 0) return { mean: 0, stdDev: 0 };
    const mean = values.reduce((sum, v) => sum + v, 0) / values.length;
    const variance =
      values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length;
    return { mean, stdDev: Math.sqrt(variance) };
  }

  /**
   * Evaluates recent metric trends against historical baseline to detect anomalies.
   */
  public async detectAnomaliesForAccount(params: {
    organizationId: string;
    workspaceId?: string;
    provider: string;
    metric: string;
    actualValue: number;
    historicalValues: number[];
    thresholdZScore?: number;
  }) {
    const { mean, stdDev } = AnomalyDetectionService.calculateStats(params.historicalValues);
    const threshold = params.thresholdZScore || 2.0;

    if (stdDev === 0 || params.historicalValues.length < 3) {
      return null;
    }

    const zScore = (params.actualValue - mean) / stdDev;
    const deviationPercentage = mean === 0 ? 0 : ((params.actualValue - mean) / mean) * 100;

    if (Math.abs(zScore) >= threshold) {
      let severity: AnomalySeverity = 'warning';
      if (Math.abs(zScore) >= 3.5 || Math.abs(deviationPercentage) >= 150) {
        severity = 'critical';
      } else if (Math.abs(zScore) < 2.5) {
        severity = 'info';
      }

      const anomaly = await AnalyticsAnomalyModel.create({
        organizationId: params.organizationId,
        workspaceId: params.workspaceId,
        provider: params.provider,
        metric: params.metric,
        severity,
        status: 'detected',
        expectedValue: Math.round(mean),
        actualValue: params.actualValue,
        deviationPercentage: Math.round(deviationPercentage * 10) / 10,
        zScore: Math.round(zScore * 100) / 100,
        detectedAt: new Date(),
      });

      return anomaly;
    }

    return null;
  }

  public async listAnomalies(organizationId: string, status?: AnomalyStatus) {
    const query: any = { organizationId, deletedAt: null };
    if (status) query.status = status;
    return AnalyticsAnomalyModel.find(query).sort({ detectedAt: -1 });
  }

  public async updateAnomalyStatus(
    organizationId: string,
    anomalyId: string,
    status: AnomalyStatus,
    userId: string
  ) {
    const anomaly = await AnalyticsAnomalyModel.findOneAndUpdate(
      { _id: anomalyId, organizationId, deletedAt: null },
      {
        $set: {
          status,
          acknowledgedBy: userId,
          acknowledgedAt: new Date(),
        },
      },
      { returnDocument: 'after' }
    );
    if (!anomaly) {
      throw new NotFoundError('Anomaly not found');
    }
    return anomaly;
  }
}

export const anomalyDetectionService = new AnomalyDetectionService();
