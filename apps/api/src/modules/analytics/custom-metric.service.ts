import { CustomMetricDefinitionModel } from '@voxera/db/models/custom-metric-definition.model';
import { SafeFormulaEvaluator } from '@voxera/data-platform';
import { NotFoundError, BadRequestError } from '../../common/errors';

export class CustomMetricService {
  public async createMetric(
    organizationId: string,
    userId: string,
    data: { name: string; key: string; formula: string; format?: 'percentage' | 'number' | 'currency'; description?: string }
  ) {
    // Validate formula syntax and test with dummy variables
    try {
      SafeFormulaEvaluator.evaluate(data.formula, {
        impressions: 1000,
        reach: 800,
        engagement: 120,
        likes: 50,
        comments: 20,
        shares: 10,
        clicks: 30,
        videoViews: 200,
        followers: 5000,
      });
    } catch (err: any) {
      throw new BadRequestError(`Invalid metric formula syntax: ${err.message}`);
    }

    const metric = await CustomMetricDefinitionModel.create({
      organizationId,
      name: data.name,
      key: data.key,
      formula: data.formula,
      format: data.format || 'number',
      description: data.description,
      createdBy: userId,
    });

    return metric;
  }

  public async listMetrics(organizationId: string) {
    return CustomMetricDefinitionModel.find({ organizationId, deletedAt: null });
  }

  public async deleteMetric(organizationId: string, metricId: string) {
    const metric = await CustomMetricDefinitionModel.findOneAndUpdate(
      { _id: metricId, organizationId, deletedAt: null },
      { deletedAt: new Date() },
      { returnDocument: 'after' }
    );
    if (!metric) {
      throw new NotFoundError('Custom metric not found');
    }
    return { success: true };
  }

  public evaluateFormula(formula: string, baseMetrics: Record<string, number>): number {
    return SafeFormulaEvaluator.evaluate(formula, baseMetrics);
  }
}

export const customMetricService = new CustomMetricService();
