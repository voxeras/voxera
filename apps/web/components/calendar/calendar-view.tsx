'use client';

import * as React from 'react';
import { useCalendarEvents } from '../../lib/query/hooks/use-calendar';
import { CalendarEventCard } from './calendar-event-card';
import { Button, Select, Spinner, EmptyState } from '@voxera/ui';

export type CalendarViewMode = 'month' | 'week' | 'day' | 'agenda';

export function CalendarView() {
  const [currentDate, setCurrentDate] = React.useState(new Date());
  const [viewMode, setViewMode] = React.useState<CalendarViewMode>('month');
  const [selectedProvider, setSelectedProvider] = React.useState<string>('all');
  const [selectedStatus, setSelectedStatus] = React.useState<string>('all');

  // Compute from/to date range strings based on current date and viewMode
  const { fromDate, toDate } = React.useMemo(() => {
    const start = new Date(currentDate);
    const end = new Date(currentDate);

    if (viewMode === 'month') {
      start.setDate(1);
      start.setHours(0, 0, 0, 0);
      end.setMonth(end.getMonth() + 1);
      end.setDate(0);
      end.setHours(23, 59, 59, 999);
    } else if (viewMode === 'week') {
      const day = start.getDay();
      start.setDate(start.getDate() - day);
      start.setHours(0, 0, 0, 0);
      end.setDate(start.getDate() + 6);
      end.setHours(23, 59, 59, 999);
    } else {
      start.setHours(0, 0, 0, 0);
      end.setHours(23, 59, 59, 999);
    }

    return {
      fromDate: start.toISOString(),
      toDate: end.toISOString(),
    };
  }, [currentDate, viewMode]);

  const { data: calendarData = [], isLoading } = useCalendarEvents({
    from: fromDate,
    to: toDate,
    provider: selectedProvider !== 'all' ? selectedProvider : undefined,
    status: selectedStatus !== 'all' ? selectedStatus : undefined,
  });

  const navigateDate = (direction: 'prev' | 'next' | 'today') => {
    if (direction === 'today') {
      setCurrentDate(new Date());
      return;
    }

    const delta = direction === 'next' ? 1 : -1;
    const next = new Date(currentDate);

    if (viewMode === 'month') {
      next.setMonth(next.getMonth() + delta);
    } else if (viewMode === 'week') {
      next.setDate(next.getDate() + delta * 7);
    } else {
      next.setDate(next.getDate() + delta);
    }

    setCurrentDate(next);
  };

  const monthName = currentDate.toLocaleString('default', { month: 'long', year: 'numeric' });

  // Generate days for Month View
  const monthDays = React.useMemo(() => {
    if (viewMode !== 'month') return [];
    const year = currentDate.getFullYear();
    const month = currentDate.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const totalDays = new Date(year, month + 1, 0).getDate();

    const days = [];
    // Padding before first day of month
    for (let i = 0; i < firstDayIndex; i++) {
      days.push({ dayNumber: null, isCurrentMonth: false, date: null });
    }
    // Days of current month
    for (let d = 1; d <= totalDays; d++) {
      const dateObj = new Date(year, month, d);
      days.push({ dayNumber: d, isCurrentMonth: true, date: dateObj });
    }
    return days;
  }, [currentDate, viewMode]);

  const providerOptions = [
    { value: 'all', label: 'All Platforms' },
    { value: 'facebook', label: 'Facebook' },
    { value: 'instagram', label: 'Instagram' },
    { value: 'linkedin', label: 'LinkedIn' },
    { value: 'twitter', label: 'X (Twitter)' },
    { value: 'youtube', label: 'YouTube' },
    { value: 'tiktok', label: 'TikTok' },
    { value: 'pinterest', label: 'Pinterest' },
    { value: 'threads', label: 'Threads' },
  ];

  const statusOptions = [
    { value: 'all', label: 'All Statuses' },
    { value: 'scheduled', label: 'Scheduled' },
    { value: 'queued', label: 'Queued' },
    { value: 'published', label: 'Published' },
    { value: 'failed', label: 'Failed' },
  ];

  return (
    <div className="space-y-4">
      {/* Calendar Top Toolbar */}
      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card dark:border-slate-800 dark:bg-slate-900 sm:flex-row sm:items-center sm:justify-between">
        {/* Left: Navigation and Date Title */}
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            {monthName}
          </h2>
          <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800">
            <Button variant="ghost" size="sm" onClick={() => navigateDate('prev')} aria-label="Previous">
              ←
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigateDate('today')}>
              Today
            </Button>
            <Button variant="ghost" size="sm" onClick={() => navigateDate('next')} aria-label="Next">
              →
            </Button>
          </div>
        </div>

        {/* Right: Filters & View Mode */}
        <div className="flex flex-wrap items-center gap-2">
          <Select
            value={selectedProvider}
            onChange={(e) => setSelectedProvider(e.target.value)}
            options={providerOptions}
            className="w-36"
          />
          <Select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            options={statusOptions}
            className="w-32"
          />
          <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800">
            {(['month', 'week', 'agenda'] as CalendarViewMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setViewMode(mode)}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
                  viewMode === mode
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Calendar Body */}
      {isLoading ? (
        <div className="flex h-96 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : viewMode === 'month' ? (
        <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card dark:border-slate-800 dark:bg-slate-900">
          {/* Day of Week Headers */}
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-xs font-semibold text-slate-600 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d} className="py-2.5">
                {d}
              </div>
            ))}
          </div>

          {/* Month Day Cells */}
          <div className="grid grid-cols-7 auto-rows-fr divide-x divide-y divide-slate-100 dark:divide-slate-800">
            {monthDays.map((cell, idx) => {
              if (!cell.isCurrentMonth || !cell.date) {
                return (
                  <div key={idx} className="min-h-[100px] bg-slate-50/50 p-2 dark:bg-slate-950/20" />
                );
              }

              const formatYMD = (d: Date) =>
                `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

              const cellDateStr = formatYMD(cell.date);
              const cellEvents = calendarData.filter((pub: any) => {
                const targetDt = pub.scheduledAtUtc || pub.publishedAt;
                if (!targetDt) return false;
                try {
                  return formatYMD(new Date(targetDt)) === cellDateStr;
                } catch {
                  return false;
                }
              });

              const isToday = formatYMD(new Date()) === cellDateStr;

              return (
                <div
                  key={idx}
                  className={`min-h-[100px] p-2 transition hover:bg-slate-50/80 dark:hover:bg-slate-800/40 ${
                    isToday ? 'bg-primary-50/30 dark:bg-primary-950/10' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                        isToday
                          ? 'bg-primary-600 font-bold text-white'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {cell.dayNumber}
                    </span>
                    {cellEvents.length > 0 && (
                      <span className="text-[10px] font-bold text-primary-600">
                        {cellEvents.length}
                      </span>
                    )}
                  </div>

                  {/* Events in cell */}
                  <div className="mt-2 space-y-1">
                    {cellEvents.slice(0, 3).map((pub) => (
                      <CalendarEventCard key={pub._id} publication={pub} compact />
                    ))}
                    {cellEvents.length > 3 && (
                      <span className="block text-[10px] font-medium text-slate-400">
                        +{cellEvents.length - 3} more
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Agenda View */
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          {calendarData.length === 0 ? (
            <EmptyState
              title="No events in this period"
              description="Schedule posts from the Composer to view them on the interactive calendar."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {calendarData.map((pub) => (
                <div key={pub._id} className="py-3">
                  <CalendarEventCard publication={pub} />
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
