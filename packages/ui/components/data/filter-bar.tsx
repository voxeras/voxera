import * as React from 'react';
import { cn } from '../../utils/cn';

export interface FilterBarProps {
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}

export function FilterBar({ children, actions, className }: FilterBarProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3 shadow-xs',
        'dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      <div className="flex flex-wrap items-center gap-2.5">{children}</div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
