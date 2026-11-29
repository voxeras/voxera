'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { WorkflowNode } from './workflow-node';
import { TriggerSelector } from './trigger-selector';
import { ConditionBuilder } from './condition-builder';
import { ActionSelector } from './action-selector';
import { Button, Input, Switch } from '@voxera/ui';
import { useCreateAutomation, useUpdateAutomation } from '../hooks/use-automations';
import type {
  AutomationRule,
  TriggerType,
  WorkflowCondition,
  WorkflowAction,
} from '../types/automation.types';
import { notify } from '@/lib/feedback/notify';

export interface AutomationBuilderProps {
  initialRule?: AutomationRule;
}

export function AutomationBuilder({ initialRule }: AutomationBuilderProps) {
  const { t } = useI18n();
  const router = useRouter();
  const createMutation = useCreateAutomation();
  const updateMutation = useUpdateAutomation();

  const [name, setName] = React.useState(initialRule?.name || 'New Custom Automation');
  const [description, setDescription] = React.useState(initialRule?.description || '');
  const [enabled, setEnabled] = React.useState(initialRule?.enabled ?? true);
  const [triggerType, setTriggerType] = React.useState<TriggerType>(
    initialRule?.trigger?.type || 'inbox.message_received'
  );
  const [conditions, setConditions] = React.useState<WorkflowCondition[]>(
    initialRule?.conditions || [
      { id: 'c-1', field: 'sentiment', operator: 'matches_sentiment', value: 'negative' },
    ]
  );
  const [actions, setActions] = React.useState<WorkflowAction[]>(
    initialRule?.actions || [{ id: 'a-1', type: 'send_notification', config: {} }]
  );

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      if (initialRule) {
        await updateMutation.mutateAsync({
          automationId: initialRule.id,
          data: {
            name,
            description,
            enabled,
            trigger: { type: triggerType },
            conditions,
            actions,
          },
        });
      } else {
        await createMutation.mutateAsync({
          name,
          description,
          enabled,
          trigger: { type: triggerType },
          conditions,
          actions,
        });
      }
      router.push('/automations');
    } catch (err: any) {
      notify.error(err.message || 'Failed to save automation rule');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {/* Rule Meta */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex-1 space-y-3">
            <Input
              label={t('ui.componentsAutomationBuilder.automationRuleName')}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t('ui.componentsAutomationBuilder.eGVipCustomerTicket')}
              required
            />
            <Input
              label={t('ui.analyticsCustomMetrics.descriptionOptional')}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('ui.componentsAutomationBuilder.describeTheWorkflowIntent')}
            />
          </div>

          <div className="flex items-center gap-3 self-start sm:self-auto rounded-xl bg-slate-50 p-4 dark:bg-slate-950/40">
            <div>
              <span className="text-xs font-bold text-slate-900 dark:text-white block">
                <T k="ui.componentsAutomationBuilder.ruleStatus" />
              </span>
              <span className="text-[11px] text-slate-400">
                {enabled ? 'Active and executing' : 'Paused / Inactive'}
              </span>
            </div>
            <Switch checked={enabled} onChange={setEnabled} />
          </div>
        </div>
      </div>

      {/* Visual Workflow Canvas */}
      <div className="space-y-4">
        {/* Step 1: Trigger */}
        <WorkflowNode
          stepNumber={1}
          type="Trigger"
          title={t('ui.automationsAutomationId.eventTrigger')}
          subtitle="Define which social media or publishing lifecycle event starts this workflow."
        >
          <TriggerSelector value={triggerType} onChange={setTriggerType} />
        </WorkflowNode>

        {/* Step 2: Conditions */}
        <WorkflowNode
          stepNumber={2}
          type="Condition"
          title={t('ui.componentsAutomationBuilder.logicalFiltersOptional')}
          subtitle="Specify match criteria to execute actions only when conditions are met."
        >
          <ConditionBuilder conditions={conditions} onChange={setConditions} />
        </WorkflowNode>

        {/* Step 3: Actions */}
        <WorkflowNode
          stepNumber={3}
          type="Action"
          title={t('ui.componentsAutomationBuilder.workflowActions')}
          subtitle="Sequential operations executed automatically by the background engine."
        >
          <ActionSelector actions={actions} onChange={setActions} />
        </WorkflowNode>
      </div>

      {/* Footer Controls */}
      <div className="flex items-center justify-end gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Button variant="outline" size="sm" type="button" onClick={() => router.push('/automations')}>
          <T k="feedback.cancel" />
        </Button>
        <Button
          variant="default"
          size="sm"
          type="submit"
          isLoading={createMutation.isPending || updateMutation.isPending}
          className="font-bold shadow-xs"
        >
          <T k="ui.componentsAutomationBuilder.saveAutomationRule" />
        </Button>
      </div>
    </form>
  );
}
