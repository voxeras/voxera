'use client';

import * as React from 'react';
import { PerformanceTable } from '@voxera/ui';
import type { ReportBlock } from '../../types/report.types';

export function TableBlock({ block }: { block: ReportBlock }) {
  const rows = Array.isArray(block.config.tableRows) ? block.config.tableRows : [];

  return (
    <div className="space-y-2">
      <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
        {block.title}
      </h4>
      {rows.length === 0 ? (
        <p className="py-6 text-sm text-slate-500">This table has no rows from the API. Empty stays empty.</p>
      ) : (
        <PerformanceTable rows={rows} />
      )}
    </div>
  );
}
