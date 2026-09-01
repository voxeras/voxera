import * as React from 'react';
import { cn } from '../../utils/cn';

export interface PerformanceRow {
  id: string;
  title: string;
  subtitle?: string;
  provider?: string;
  metric1: string | number; // e.g. Reach
  metric2: string | number; // e.g. Engagements
  metric3: string | number; // e.g. Rate
  onClick?: () => void;
}

export interface PerformanceTableProps {
  headers?: [string, string, string, string]; // [Item, Metric1, Metric2, Metric3]
  rows: PerformanceRow[];
  className?: string;
}

export function PerformanceTable({
  headers = ['Content / Channel', 'Impressions', 'Engagements', 'Eng. Rate'],
  rows,
  className,
}: PerformanceTableProps) {
  return (
    <div className={cn('overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900', className)}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
          <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
            <tr>
              <th className="px-4 py-3">{headers[0]}</th>
              <th className="px-4 py-3 text-right">{headers[1]}</th>
              <th className="px-4 py-3 text-right">{headers[2]}</th>
              <th className="px-4 py-3 text-right">{headers[3]}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map((row) => (
              <tr
                key={row.id}
                onClick={row.onClick}
                className={cn(
                  'transition hover:bg-slate-50/60 dark:hover:bg-slate-800/40',
                  row.onClick && 'cursor-pointer'
                )}
              >
                <td className="px-4 py-3">
                  <div className="flex flex-col">
                    <span className="font-semibold text-slate-900 dark:text-white truncate max-w-xs">
                      {row.title}
                    </span>
                    {row.subtitle && (
                      <span className="text-[11px] text-slate-400">{row.subtitle}</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-right font-mono font-medium text-slate-800 dark:text-slate-200">
                  {row.metric1}
                </td>
                <td className="px-4 py-3 text-right font-mono font-medium text-slate-800 dark:text-slate-200">
                  {row.metric2}
                </td>
                <td className="px-4 py-3 text-right font-mono font-bold text-primary-600 dark:text-primary-400">
                  {row.metric3}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
