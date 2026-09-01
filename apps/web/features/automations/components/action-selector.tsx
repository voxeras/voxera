'use client';

import * as React from 'react';
import { Select, Button } from '@voxera/ui';
import type { WorkflowAction, ActionType } from '../types/automation.types';

export interface ActionSelectorProps {
  actions: WorkflowAction[];
  onChange: (actions: WorkflowAction[]) => void;
}

export function ActionSelector({ actions, onChange }: ActionSelectorProps) {
  const handleAdd = () => {
    onChange([
      ...actions,
      {
        id: `act-${Date.now()}`,
        type: 'send_notification',
        config: {},
      },
    ]);
  };

  const handleUpdate = (id: string, partial: Partial<WorkflowAction>) => {
    onChange(actions.map((a) => (a.id === id ? { ...a, ...partial } : a)));
  };

  const handleRemove = (id: string) => {
    onChange(actions.filter((a) => a.id !== id));
  };

  return (
    <div className="space-y-3">
      {actions.map((act, idx) => (
        <div
          key={act.id}
          className="flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 p-3 dark:bg-slate-950/40"
        >
          <span className="text-[10px] font-bold uppercase text-slate-400">
            THEN ({idx + 1})
          </span>

          <Select
            value={act.type}
            onChange={(e: any) => handleUpdate(act.id, { type: e.target.value as ActionType })}
            options={[
              { value: 'send_notification', label: '🔔 Send App / Email Notification' },
              { value: 'assign_conversation', label: '👤 Auto-Assign to Team Member' },
              { value: 'tag_customer', label: '🏷️ Add Customer Attribute / Tag' },
              { value: 'create_draft', label: '📝 Create Content Draft' },
              { value: 'send_webhook', label: '⚡ Dispatch Webhook Event' },
            ]}
            className="w-64"
          />

          <Button
            variant="ghost"
            size="sm"
            onClick={() => handleRemove(act.id)}
            className="text-rose-500 hover:text-rose-700 text-xs"
          >
            ✕
          </Button>
        </div>
      ))}

      <Button variant="outline" size="sm" onClick={handleAdd} className="text-xs">
        + Add Execution Action
      </Button>
    </div>
  );
}
