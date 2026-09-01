'use client';

import * as React from 'react';
import { PerformanceTable } from '@voxera/ui';
import type { ReportBlock } from '../../types/report.types';

export function TableBlock({ block }: { block: ReportBlock }) {
  const rows = block.config.tableRows || [
    { id: '1', title: 'Q3 Product Announcement Post', metric1: '54.2k', metric2: '4.2k', metric3: '7.8%' },
    { id: '2', title: 'Customer Success Reel #4', metric1: '41.1k', metric2: '3.6k', metric3: '8.7%' },
  ];

  return (
    <div className="space-y-2">
      <h4 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
        {block.title}
      </h4>
      <PerformanceTable rows={rows} />
    </div>
  );
}
