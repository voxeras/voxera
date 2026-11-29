'use client';

import { useParams, useRouter } from 'next/navigation';
import * as React from 'react';

export default function AnalyticsReportDetailPage() {
  const params = useParams();
  const router = useRouter();
  const reportId = String(params.reportId || '');

  React.useEffect(() => {
    router.replace(reportId ? `/reports/${reportId}` : '/reports');
  }, [reportId, router]);

  return null;
}
