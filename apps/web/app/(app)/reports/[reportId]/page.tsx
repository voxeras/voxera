'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useReport } from '../../../../features/reports/hooks/use-reports';
import { ReportPreview } from '../../../../features/reports/components/report-preview';
import { ScheduleReportModal } from '../../../../features/reports/components/schedule-report-modal';
import { Spinner, Button } from '@voxera/ui';

export default function ReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const reportId = params.reportId as string;

  const { data: report, isLoading } = useReport(reportId);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = React.useState(false);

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
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.reportsReportIdEdit.reportNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/reports')}>
          <T k="ui.reportsReportIdEdit.returnToReports" />
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/reports')}>
          ← Back to Reports
        </Button>
      </div>

      <ReportPreview
        report={report}
        onEdit={() => router.push(`/reports/${reportId}/edit`)}
        onSchedule={() => setIsScheduleModalOpen(true)}
      />

      {isScheduleModalOpen && (
        <ScheduleReportModal
          isOpen={isScheduleModalOpen}
          onClose={() => setIsScheduleModalOpen(false)}
          reportId={reportId}
          initialSchedule={report.schedule}
        />
      )}
    </div>
  );
}
