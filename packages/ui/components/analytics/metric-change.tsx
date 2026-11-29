import * as React from 'react';
import { cn } from '../../utils/cn';
import { UiText } from '../ui-text';

export interface MetricChangeProps {
  value: number; // e.g. +12.5 or -3.2
  period?: string; // e.g. "vs previous period"
  className?: string;
}

export function MetricChange({ value, period = 'vs prev. period', className }: MetricChangeProps) {
  const isPositive = value > 0;
  const isNeutral = value === 0;

  return (
    <div
      className={cn(
        'inline-flex items-center gap-1 text-xs font-semibold',
        isPositive
          ? 'text-emerald-600 dark:text-emerald-400'
          : isNeutral
          ? 'text-slate-500 dark:text-slate-400'
          : 'text-rose-600 dark:text-rose-400',
        className
      )}
    >
      <span className="text-sm leading-none font-bold">
        {isPositive ? '↑' : isNeutral ? '→' : '↓'}
      </span>
      <span>
        {isPositive ? `+${value.toFixed(1)}%` : isNeutral ? '0.0%' : `${value.toFixed(1)}%`}
      </span>
      {period && (
        <span className="text-[10px] font-normal text-slate-400 dark:text-slate-500">
          <UiText v={period} />
        </span>
      )}
    </div>
  );
}
