'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Select, Input, Button } from '@voxera/ui';
import type { WorkflowCondition, ConditionOperator } from '../types/automation.types';

export interface ConditionBuilderProps {
  conditions: WorkflowCondition[];
  onChange: (conditions: WorkflowCondition[]) => void;
}

export function ConditionBuilder({ conditions, onChange }: ConditionBuilderProps) {
  const { t } = useI18n();
  const handleAdd = () => {
    onChange([
      ...conditions,
      {
        id: `cond-${Date.now()}`,
        field: 'sentiment',
        operator: 'matches_sentiment',
        value: 'negative',
      },
    ]);
  };

  const handleUpdate = (id: string, partial: Partial<WorkflowCondition>) => {
    onChange(
      conditions.map((c) => (c.id === id ? { ...c, ...partial } : c))
    );
  };

  const handleRemove = (id: string) => {
    onChange(conditions.filter((c) => c.id !== id));
  };

  return (
    <div className="space-y-3">
      {conditions.map((cond, idx) => (
        <div
          key={cond.id}
          className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/40"
        >
          <span className="text-[10px] font-bold uppercase text-slate-400">
            {idx === 0 ? 'IF' : 'AND'}
          </span>

          <Select
            value={cond.field}
            onChange={(e: any) =>
              handleUpdate(cond.id, e.target.value === 'intent' ? { field: 'intent', operator: 'matches_intent', value: 'question' } : { field: e.target.value })
            }
            options={[
              { value: 'intent', label: 'Message intent (AI)' },
              { value: 'sentiment', label: 'Sentiment Score' },
              { value: 'text', label: 'Message Text' },
              { value: 'follower_count', label: 'Author Follower Count' },
              { value: 'provider', label: 'Social Platform' },
            ]}
            className="w-36"
          />

          {cond.field === 'intent' ? (
            <>
              <span className="text-xs text-slate-500"><T k="ui.componentsConditionBuilder.is" /></span>
              <select
                aria-label={t('ui.componentsConditionBuilder.intent')}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-900"
                value={String(cond.value)}
                onChange={(e) => handleUpdate(cond.id, { value: e.target.value })}
              >
                <option value="question"><T k="ui.componentsConditionBuilder.aQuestion" /></option>
                <option value="complaint"><T k="ui.componentsConditionBuilder.aComplaint" /></option>
                <option value="purchase_intent"><T k="ui.componentsConditionBuilder.interestInBuying" /></option>
                <option value="praise"><T k="ui.componentsConditionBuilder.praise" /></option>
                <option value="spam"><T k="ui.componentsConditionBuilder.spam" /></option>
              </select>
              <span className="w-full text-xs text-slate-500"><T k="ui.componentsConditionBuilder.usesAbout10AiCredits" /></span>
            </>
          ) : (
          <>
          <Select
            value={cond.operator}
            onChange={(e: any) =>
              handleUpdate(cond.id, { operator: e.target.value as ConditionOperator })
            }
            options={[
              { value: 'matches_sentiment', label: 'matches' },
              { value: 'contains', label: 'contains' },
              { value: 'equals', label: 'equals' },
              { value: 'greater_than', label: 'greater than' },
            ]}
            className="w-32"
          />

          <Input
            value={cond.value}
            onChange={(e) => handleUpdate(cond.id, { value: e.target.value })}
            placeholder={t('ui.componentsConditionBuilder.value')}
            className="w-36"
          />
          </>
          )}

          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleRemove(cond.id)}
            className="text-rose-500 hover:text-rose-700 text-xs"
          >
            ✕
          </Button>
        </div>
      ))}

      <Button variant="outline" size="sm" onClick={handleAdd} className="text-xs">
        + Add Condition Rule
      </Button>
    </div>
  );
}
