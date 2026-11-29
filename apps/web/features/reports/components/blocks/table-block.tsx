'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { PerformanceTable } from '@voxera/ui';
import type { ReportBlock } from '../../types/report.types';

export function TableBlock({ block }: { block: ReportBlock }) {
  const rows = Array.isArray(block.config.tableRows) ? block.config.tableRows : [];

  return (
    <div className="space-y-2">
      <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
        <T k={block.title} />
      </h4>
      {rows.length === 0 ? (
        <p className="py-6 text-sm text-slate-500"><T k="ui.blocksTableBlock.thisTableHasNoRows" /></p>
      ) : (
        <PerformanceTable rows={rows} />
      )}
    </div>
  );
}
