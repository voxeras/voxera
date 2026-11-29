'use client';

import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Badge } from '@voxera/ui';

export interface WorkflowNodeProps {
  stepNumber: number;
  type: 'Trigger' | 'Condition' | 'Action';
  title: string;
  subtitle?: string;
  onRemove?: () => void;
  children?: React.ReactNode;
}

export function WorkflowNode({
  stepNumber,
  type,
  title,
  subtitle,
  onRemove,
  children,
}: WorkflowNodeProps) {
  const { t } = useI18n();
  return (
    <div className="relative rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-600 text-xs font-black text-white">
            {stepNumber}
          </span>
          <Badge
            variant={
              type === 'Trigger' ? 'primary' : type === 'Condition' ? 'warning' : 'success'
            }
            size="sm"
            className="text-[10px] uppercase font-bold"
          >
            {type}
          </Badge>
          <span className="text-xs font-bold text-slate-900 dark:text-white">
            {title}
          </span>
        </div>

        {onRemove && (
          <button
            onClick={onRemove}
            className="text-slate-400 hover:text-rose-600 text-xs transition"
            title={t('ui.componentsWorkflowNode.deleteStep')}
          >
            ✕
          </button>
        )}
      </div>

      {subtitle && <p className="text-xs text-slate-400">{subtitle}</p>}

      {children && <div className="pt-2">{children}</div>}
    </div>
  );
}
