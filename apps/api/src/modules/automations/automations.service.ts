import { AutomationRuleModel } from '@voxera/db/models/automation-rule.model';
import { AutomationRunModel } from '@voxera/db/models/automation-run.model';
import { NotFoundError } from '../../common/errors';

export class AutomationsService {
  public async listAutomations(organizationId: string, workspaceId: string) {
    const rules = await AutomationRuleModel.find({
      organizationId,
      workspaceId,
      deletedAt: null,
    }).sort({ createdAt: -1 });

    return rules.map((r) => ({
      id: r._id.toString(),
      name: r.name,
      description: r.description,
      enabled: r.enabled,
      trigger: r.trigger,
      conditions: r.conditions,
      actions: r.actions,
      stats: r.stats,
      createdAt: r.createdAt.toISOString(),
    }));
  }

  public async getAutomationById(organizationId: string, automationId: string) {
    const rule = await AutomationRuleModel.findOne({
      _id: automationId,
      organizationId,
      deletedAt: null,
    });

    if (!rule) throw new NotFoundError('Automation rule not found');

    return {
      id: rule._id.toString(),
      name: rule.name,
      description: rule.description,
      enabled: rule.enabled,
      trigger: rule.trigger,
      conditions: rule.conditions,
      actions: rule.actions,
      stats: rule.stats,
      createdAt: rule.createdAt.toISOString(),
    };
  }

  public async createAutomation(
    organizationId: string,
    workspaceId: string,
    userId: string,
    data: any
  ) {
    const rule = await AutomationRuleModel.create({
      ...data,
      organizationId,
      workspaceId,
      createdBy: userId,
    });

    return {
      id: rule._id.toString(),
      name: rule.name,
      description: rule.description,
      enabled: rule.enabled,
      trigger: rule.trigger,
      conditions: rule.conditions,
      actions: rule.actions,
      stats: rule.stats,
      createdAt: rule.createdAt.toISOString(),
    };
  }

  public async updateAutomation(organizationId: string, automationId: string, updates: any) {
    const rule = await AutomationRuleModel.findOneAndUpdate(
      { _id: automationId, organizationId, deletedAt: null },
      { $set: updates },
      { returnDocument: 'after' }
    );

    if (!rule) throw new NotFoundError('Automation rule not found');
    return {
      id: rule._id.toString(),
      name: rule.name,
      description: rule.description,
      enabled: rule.enabled,
      trigger: rule.trigger,
      conditions: rule.conditions,
      actions: rule.actions,
      stats: rule.stats,
      createdAt: rule.createdAt.toISOString(),
    };
  }

  public async deleteAutomation(organizationId: string, automationId: string) {
    await AutomationRuleModel.updateOne(
      { _id: automationId, organizationId },
      { $set: { deletedAt: new Date() } }
    );
    return { success: true };
  }

  public async getRuns(organizationId: string, automationId: string) {
    const runs = await AutomationRunModel.find({
      organizationId,
      automationRuleId: automationId,
      deletedAt: null,
    }).sort({ createdAt: -1 }).limit(30);

    return runs.map((r) => ({
      id: r._id.toString(),
      automationRuleId: r.automationRuleId,
      triggerEvent: r.triggerEvent,
      status: r.status,
      stepsExecuted: r.stepsExecuted,
      totalSteps: r.totalSteps,
      durationMs: r.durationMs,
      error: r.error,
      createdAt: r.createdAt.toISOString(),
    }));
  }
}
