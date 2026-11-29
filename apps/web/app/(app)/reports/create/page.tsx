'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ReportBuilder } from '../../../../features/reports/components/report-builder';
import { Button } from '@voxera/ui';

export default function CreateReportPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/reports')}>
          ← Back to Reports
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.reportsCreate.customReportBuilder" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.reportsCreate.composeAndArrangeAnalyticalBlocks" />
          </p>
        </div>
      </div>

      <ReportBuilder />
    </div>
  );
}
