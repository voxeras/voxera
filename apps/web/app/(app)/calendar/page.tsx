'use client';

import * as React from 'react';
import Link from 'next/link';
import { CalendarView } from '../../../components/calendar/calendar-view';
import { Button } from '@voxera/ui';

export default function CalendarPage() {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Publishing Calendar
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Interactive multi-channel timeline and schedule organizer.
          </p>
        </div>

        <Link href="/compose">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + Schedule Post
          </Button>
        </Link>
      </div>

      <CalendarView />
    </div>
  );
}
