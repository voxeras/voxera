import * as React from 'react';
import { cn } from '../../utils/cn';

export interface Column<T> {
  key: string;
  header: React.ReactNode;
  render?: (item: T, index: number) => React.ReactNode;
  width?: string;
  align?: 'left' | 'center' | 'right';
  sortable?: boolean;
}

export interface DataTableProps<T> {
  columns: Column<T>[];
  data: T[];
  keyExtractor: (item: T, index: number) => string;
  selectedIds?: string[];
  onSelectRow?: (id: string, item: T) => void;
  onSelectAll?: (selected: boolean) => void;
  isLoading?: boolean;
  emptyMessage?: React.ReactNode;
  onRowClick?: (item: T) => void;
  className?: string;
}

export function DataTable<T extends { _id?: string; id?: string }>({
  columns,
  data,
  keyExtractor,
  selectedIds,
  onSelectRow,
  onSelectAll,
  isLoading = false,
  emptyMessage = 'No data available',
  onRowClick,
  className,
}: DataTableProps<T>) {
  const isSelectable = Boolean(onSelectRow);
  const allSelected = data.length > 0 && selectedIds?.length === data.length;
  const someSelected = Boolean(selectedIds && selectedIds.length > 0 && selectedIds.length < data.length);

  return (
    <div className={cn('w-full overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900', className)}>
      <table className="w-full text-left text-sm text-slate-700 dark:text-slate-300">
        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-400">
          <tr>
            {isSelectable && (
              <th className="w-10 px-4 py-3 text-center">
                <input
                  type="checkbox"
                  checked={allSelected}
                  ref={(input) => {
                    if (input) input.indeterminate = someSelected;
                  }}
                  onChange={(e) => onSelectAll?.(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-900"
                />
              </th>
            )}
            {columns.map((col) => (
              <th
                key={col.key}
                style={{ width: col.width }}
                className={cn(
                  'px-4 py-3',
                  col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'
                )}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {isLoading ? (
            Array.from({ length: 4 }).map((_, rIdx) => (
              <tr key={`skel-${rIdx}`} className="animate-pulse">
                {isSelectable && <td className="px-4 py-3.5"><div className="h-4 w-4 rounded bg-slate-200 dark:bg-slate-800" /></td>}
                {columns.map((col) => (
                  <td key={`skel-${col.key}`} className="px-4 py-3.5">
                    <div className="h-4 rounded bg-slate-200 dark:bg-slate-800" style={{ width: '70%' }} />
                  </td>
                ))}
              </tr>
            ))
          ) : data.length === 0 ? (
            <tr>
              <td
                colSpan={columns.length + (isSelectable ? 1 : 0)}
                className="py-12 text-center text-sm text-slate-500 dark:text-slate-400"
              >
                {emptyMessage}
              </td>
            </tr>
          ) : (
            data.map((item, index) => {
              const key = keyExtractor(item, index);
              const isSelected = selectedIds?.includes(key);

              return (
                <tr
                  key={key}
                  onClick={() => onRowClick?.(item)}
                  className={cn(
                    'transition-colors duration-100 hover:bg-slate-50/80 dark:hover:bg-slate-800/50',
                    isSelected && 'bg-primary-50/40 dark:bg-primary-950/20',
                    onRowClick && 'cursor-pointer'
                  )}
                >
                  {isSelectable && (
                    <td
                      className="w-10 px-4 py-3 text-center"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => onSelectRow?.(key, item)}
                        className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </td>
                  )}
                  {columns.map((col) => {
                    const content = col.render ? col.render(item, index) : ((item as Record<string, unknown>)[col.key] as React.ReactNode);
                    return (
                      <td
                        key={col.key}
                        className={cn(
                          'px-4 py-3 font-normal',
                          col.align === 'center' ? 'text-center' : col.align === 'right' ? 'text-right' : 'text-left'
                        )}
                      >
                        {content}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
