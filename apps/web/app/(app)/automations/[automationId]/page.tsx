'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAutomation } from '../../../../features/automations/hooks/use-automations';
import { WorkflowNode } from '../../../../features/automations/components/workflow-node';
import { Button, Badge, Spinner } from '@voxera/ui';

export default function AutomationDetailPage() {
  const { t } = useI18n();
  const params = useParams();
  const router = useRouter();
  const automationId = params.automationId as string;

  const { data: rule, isLoading } = useAutomation(automationId);

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (!rule) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.automationsAutomationIdEdit.ruleNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/automations')}>
          <T k="ui.automationsAutomationIdEdit.returnToAutomations" />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
              {rule.name}
            </h1>
            <Badge variant={rule.enabled ? 'success' : 'outline'} size="sm">
              {rule.enabled ? 'Active' : 'Paused'}
            </Badge>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {rule.description || 'Configured automated community workflow.'}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/automations/${automationId}/runs`)}
            className="text-xs"
          >
            <T k="ui.automationsAutomationId.viewRunHistory" />{rule.stats?.runsCount || 0})
          </Button>
          <Button
            variant="default"
            size="sm"
            onClick={() => router.push(`/automations/${automationId}/edit`)}
            className="text-xs"
          >
            <T k="ui.automationsAutomationId.editWorkflow" />
          </Button>
        </div>
      </div>

      {/* Visual Workflow Display */}
      <div className="space-y-4">
        <WorkflowNode
          stepNumber={1}
          type="Trigger"
          title={t('ui.automationsAutomationId.eventTrigger')}
          subtitle={t('automationId.firesWhen', { trigger: String(rule.trigger.type) })}
        />

        {rule.conditions.length > 0 && (
          <WorkflowNode
            stepNumber={2}
            type="Condition"
            title={t('ui.automationsAutomationId.filtersGuardrails')}
            subtitle={t('automationId.conditionRulesActive', { count: String(rule.conditions.length) })}
          >
            <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              {rule.conditions.map((c) => (
                <div key={c.id} className="rounded-lg bg-slate-50 p-2 font-mono dark:bg-slate-950/40">
                  {c.field} {c.operator} &quot;{c.value}&quot;
                </div>
              ))}
            </div>
          </WorkflowNode>
        )}

        <WorkflowNode
          stepNumber={rule.conditions.length > 0 ? 3 : 2}
          type="Action"
          title={t('ui.automationsAutomationId.automatedActions')}
          subtitle={t('automationId.actionsExecutedUponMatch', { count: String(rule.actions.length) })}
        >
          <div className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {rule.actions.map((a, i) => (
              <div key={a.id} className="rounded-lg bg-slate-50 p-2 font-mono dark:bg-slate-950/40">
                <T k="ui.automationsAutomationId.step" />{' '}{i + 1}: {a.type}
              </div>
            ))}
          </div>
        </WorkflowNode>
      </div>
    </div>
  );
}
