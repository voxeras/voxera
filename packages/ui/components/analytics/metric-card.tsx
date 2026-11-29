import * as React from 'react';
import { cn } from '../../utils/cn';
import { MetricChange } from './metric-change';
import { Skeleton } from '../primitives/skeleton';
import { UiText } from '../ui-text';

export interface MetricCardProps {
  label: string;
  value: string | number;
  change?: number;
  period?: string;
  subtext?: string;
  icon?: React.ReactNode;
  isLoading?: boolean;
  className?: string;
}

export function MetricCard({
  label,
  value,
  change,
  period,
  subtext,
  icon,
  isLoading = false,
  className,
}: MetricCardProps) {
  if (isLoading) {
    return (
      <div className={cn('rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900', className)}>
        <div className="flex items-center justify-between">
          <Skeleton className="h-3.5 w-24 rounded-md" />
          <Skeleton className="h-8 w-8 rounded-full" />
        </div>
        <Skeleton className="mt-4 h-7 w-20 rounded-md" />
        <Skeleton className="mt-2 h-3.5 w-32 rounded-md" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
          <UiText v={label} />
        </span>
        {icon && (
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-50 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            {icon}
          </div>
        )}
      </div>

      <div className="mt-3 space-y-1">
        <div className="text-2xl font-black tracking-tight text-slate-900 dark:text-white sm:text-3xl">
          {value}
        </div>

        <div className="flex items-center gap-2">
          {typeof change === 'number' && (
            <MetricChange value={change} period={period} />
          )}
          {subtext && !change && (
            <span className="text-[11px] text-slate-400">{subtext}</span>
          )}
        </div>
      </div>
    </div>
  );
}
