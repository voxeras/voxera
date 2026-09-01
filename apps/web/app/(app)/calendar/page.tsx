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
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Publishing Calendar
          </h1>
          <p className="text-xs text-slate-500">
            Interactive multi-channel timeline and schedule organizer.
          </p>
        </div>

        <Link href="/app/compose">
          <Button variant="default" size="sm" className="font-semibold shadow-xs">
            + Schedule Post
          </Button>
        </Link>
      </div>

      <CalendarView />
    </div>
  );
}
