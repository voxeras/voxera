import * as React from 'react';
import { cn } from '../../utils/cn';
import { Skeleton } from '../primitives/skeleton';
import { EmptyState } from '../data/empty-state';

export interface ChartContainerProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
  isLoading?: boolean;
  isEmpty?: boolean;
  emptyMessage?: string;
  height?: number | string;
  children: React.ReactNode;
  className?: string;
}

export function ChartContainer({
  title,
  description,
  action,
  isLoading = false,
  isEmpty = false,
  emptyMessage = 'No analytical data available for the selected period.',
  height = 300,
  children,
  className,
}: ChartContainerProps) {
  return (
    <div
      className={cn(
        'rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900',
        className
      )}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-bold text-slate-900 dark:text-white sm:text-base">
            {title}
          </h3>
          {description && (
            <p className="text-xs text-slate-400 dark:text-slate-500">
              {description}
            </p>
          )}
        </div>
        {action && <div>{action}</div>}
      </div>

      <div
        className="relative w-full flex items-center justify-center"
        style={{ height: typeof height === 'number' ? `${height}px` : height }}
      >
        {isLoading ? (
          <div className="w-full h-full space-y-3 p-2">
            <Skeleton className="h-full w-full rounded-xl" />
          </div>
        ) : isEmpty ? (
          <EmptyState title="No Data" description={emptyMessage} />
        ) : (
          children
        )}
      </div>
    </div>
  );
}
