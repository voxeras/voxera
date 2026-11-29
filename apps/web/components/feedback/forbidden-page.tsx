'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { Button } from '@voxera/ui';

export interface ForbiddenPageProps {
  requiredPermission?: string;
  onSwitchWorkspace?: () => void;
}

export function ForbiddenPage({
  requiredPermission,
  onSwitchWorkspace,
}: ForbiddenPageProps) {
  return (
    <div className="flex min-h-[500px] flex-col items-center justify-center text-center p-6">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-50 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400">
        <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
        </svg>
      </div>
      <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
        <T k="ui.feedbackForbiddenPage.accessRestricted403" />
      </h1>
      <p className="mt-2 max-w-md text-xs text-slate-600 dark:text-slate-400">
        You do not have sufficient permissions to view this resource.
        {requiredPermission && (
          <span className="block mt-1 font-mono text-[11px] text-amber-600 dark:text-amber-400">
            <T k="ui.feedbackForbiddenPage.requiredPermission" />{' '}{requiredPermission}
          </span>
        )}
      </p>

      <div className="mt-6 flex items-center gap-3">
        <Link href="/home">
          <Button variant="default" size="sm">
            <T k="ui.feedbackForbiddenPage.goToDashboard" />
          </Button>
        </Link>
        {onSwitchWorkspace && (
          <Button variant="outline" size="sm" onClick={onSwitchWorkspace}>
            <T k="ui.feedbackForbiddenPage.switchWorkspace" />
          </Button>
        )}
      </div>
    </div>
  );
}
