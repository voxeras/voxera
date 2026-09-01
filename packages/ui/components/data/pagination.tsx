import * as React from 'react';
import { cn } from '../../utils/cn';
import { Button } from '../primitives/button';

export interface PaginationProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  pageSize?: number;
  totalItems?: number;
  className?: string;
}

export function Pagination({
  currentPage,
  totalPages,
  onPageChange,
  pageSize,
  totalItems,
  className,
}: PaginationProps) {
  const canGoPrevious = currentPage > 1;
  const canGoNext = currentPage < totalPages;

  return (
    <div
      className={cn(
        'flex items-center justify-between px-2 py-3 text-xs text-slate-600 dark:text-slate-400',
        className
      )}
    >
      <div>
        {totalItems !== undefined && pageSize !== undefined ? (
          <span>
            Showing{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {(currentPage - 1) * pageSize + 1}
            </strong>{' '}
            to{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {Math.min(currentPage * pageSize, totalItems)}
            </strong>{' '}
            of{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">
              {totalItems}
            </strong>{' '}
            results
          </span>
        ) : (
          <span>
            Page <strong className="font-semibold text-slate-900 dark:text-white">{currentPage}</strong> of{' '}
            <strong className="font-semibold text-slate-900 dark:text-white">{totalPages || 1}</strong>
          </span>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <Button
          variant="outline"
          size="sm"
          disabled={!canGoPrevious}
          onClick={() => onPageChange(currentPage - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          disabled={!canGoNext}
          onClick={() => onPageChange(currentPage + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}
