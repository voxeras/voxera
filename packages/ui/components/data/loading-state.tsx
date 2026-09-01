import * as React from 'react';
import { cn } from '../../utils/cn';
import { Spinner } from '../primitives/spinner';

export interface LoadingStateProps {
  message?: string;
  className?: string;
}

export function LoadingState({
  message = 'Loading...',
  className,
}: LoadingStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center gap-3 py-12 text-center text-sm text-slate-500 dark:text-slate-400',
        className
      )}
    >
      <Spinner size="lg" color="primary" />
      <span className="text-xs font-medium">{message}</span>
    </div>
  );
}
