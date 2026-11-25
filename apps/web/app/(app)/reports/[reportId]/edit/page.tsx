'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useReport } from '../../../../../features/reports/hooks/use-reports';
import { ReportBuilder } from '../../../../../features/reports/components/report-builder';
import { Spinner, Button } from '@voxera/ui';

export default function EditReportPage() {
  const params = useParams();
  const router = useRouter();
  const reportId = params.reportId as string;

  const { data: report, isLoading } = useReport(reportId);

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (!report) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">Report Not Found</h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/reports')}>
          Return to Reports
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push(`/reports/${reportId}`)}>
          ← Back to Preview
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Editing Report: {report.title}
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Rearrange blocks, adjust metrics, or modify report sections.
          </p>
        </div>
      </div>

      <ReportBuilder initialReport={report} />
    </div>
  );
}
