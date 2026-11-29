'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { Button } from '@voxera/ui';

export function NotFoundPage() {
  return (
    <div className="flex min-h-[500px] flex-col items-center justify-center text-center p-6">
      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
        <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      </div>
      <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-2xl">
        <T k="ui.notFoundPage.pageNotFound404" />
      </h1>
      <p className="mt-2 max-w-md text-xs text-slate-600 dark:text-slate-400">
        <T k="ui.notFoundPage.thePageOrResourceYou" />
      </p>

      <div className="mt-6">
        <Link href="/home">
          <Button variant="default" size="sm">
            <T k="ui.notFoundPage.returnToDashboard" />
          </Button>
        </Link>
      </div>
    </div>
  );
}
