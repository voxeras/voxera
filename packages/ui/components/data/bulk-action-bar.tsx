import * as React from 'react';
import { cn } from '../../utils/cn';
import { Button } from '../primitives/button';

export interface BulkActionBarProps {
  selectedCount: number;
  onClearSelection: () => void;
  children: React.ReactNode;
  className?: string;
}

export function BulkActionBar({
  selectedCount,
  onClearSelection,
  children,
  className,
}: BulkActionBarProps) {
  if (selectedCount === 0) return null;

  return (
    <div
      className={cn(
        'fixed bottom-6 left-1/2 -translate-x-1/2 z-40 flex items-center gap-4 rounded-xl border border-slate-700 bg-slate-900 px-5 py-3 text-white shadow-2xl animate-in slide-in-from-bottom-5 duration-200',
        'dark:border-slate-800 dark:bg-slate-950',
        className
      )}
    >
      <div className="flex items-center gap-2 text-xs font-semibold">
        <span className="flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-[10px]">
          {selectedCount}
        </span>
        <span>Selected</span>
      </div>

      <div className="h-4 w-[1px] bg-slate-700 dark:bg-slate-800" />

      <div className="flex items-center gap-2">{children}</div>

      <div className="h-4 w-[1px] bg-slate-700 dark:bg-slate-800" />

      <Button
        variant="ghost"
        size="sm"
        onClick={onClearSelection}
        className="text-slate-300 hover:bg-slate-800 hover:text-white dark:hover:bg-slate-900 text-xs"
      >
        Deselect all
      </Button>
    </div>
  );
}
