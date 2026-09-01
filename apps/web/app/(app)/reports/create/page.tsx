'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { ReportBuilder } from '../../../../features/reports/components/report-builder';
import { Button } from '@voxera/ui';

export default function CreateReportPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/app/reports')}>
          ← Back to Reports
        </Button>
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Custom Report Builder
          </h1>
          <p className="text-xs text-slate-500">
            Compose and arrange analytical blocks into a presentation-ready dossier.
          </p>
        </div>
      </div>

      <ReportBuilder />
    </div>
  );
}
