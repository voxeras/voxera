import { AnomalyDetectionService } from '../src/modules/analytics/anomaly-detection.service';
import { AnalyticsAnomalyModel } from '../src/database/models/analytics-anomaly.model';

jest.mock('../src/database/models/analytics-anomaly.model', () => ({
  AnalyticsAnomalyModel: {
    create: jest.fn().mockImplementation((a: any) => Promise.resolve({ _id: 'anomaly-1', ...a })),
    find: jest.fn().mockReturnValue({
      sort: jest.fn().mockResolvedValue([]),
    }),
  },
}));

describe('Phase 10: Statistical Rolling Anomaly Detection', () => {
  const service = new AnomalyDetectionService();

  it('should compute mean and standard deviation correctly', () => {
    // Dataset: [10, 12, 23, 23, 16, 23, 21, 16]
    // sum = 144, mean = 18
    const values = [10, 12, 23, 23, 16, 23, 21, 16];
    const stats = AnomalyDetectionService.calculateStats(values);
    expect(stats.mean).toBe(18);
    expect(stats.stdDev).toBeCloseTo(4.898, 2);
  });

  it('should detect spike anomalies when actual value exceeds Z-score threshold', async () => {
    const historical = [100, 105, 98, 102, 101, 99, 103, 100]; // Mean ~101, StdDev ~2
    const actualSpike = 350; // Major spike

    const anomaly = await service.detectAnomaliesForAccount({
      organizationId: 'org-test',
      provider: 'instagram',
      metric: 'engagement',
      actualValue: actualSpike,
      historicalValues: historical,
      thresholdZScore: 2.0,
    });

    expect(anomaly).not.toBeNull();
    expect(anomaly?.severity).toBe('critical');
    expect(anomaly?.actualValue).toBe(350);
    expect(anomaly?.zScore).toBeGreaterThan(10);
    expect(AnalyticsAnomalyModel.create).toHaveBeenCalled();
  });

  it('should not trigger anomaly when value is within normal variance', async () => {
    const historical = [100, 105, 98, 102, 101, 99, 103, 100];
    const normalValue = 104;

    const anomaly = await service.detectAnomaliesForAccount({
      organizationId: 'org-test',
      provider: 'instagram',
      metric: 'engagement',
      actualValue: normalValue,
      historicalValues: historical,
      thresholdZScore: 2.0,
    });

    expect(anomaly).toBeNull();
  });
});
