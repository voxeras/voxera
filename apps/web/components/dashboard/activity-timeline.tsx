'use client';

import * as React from 'react';

export interface ActivityItem {
  id: string;
  type: string;
  title: string;
  description?: string;
  timestamp: string | Date;
}

export interface ActivityTimelineProps {
  activities?: ActivityItem[];
}

export function ActivityTimeline({
  activities = [],
}: ActivityTimelineProps) {
  return (
    <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs transition dark:border-slate-800/80 dark:bg-slate-900">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Activity Timeline
        </h3>
        <span className="text-[10px] font-medium text-slate-400">Live</span>
      </div>

      {activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500">
            <svg className="h-4.5 w-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-xs font-medium text-slate-700 dark:text-slate-300">No recent activity</p>
          <p className="mt-0.5 text-[11px] text-slate-400 max-w-[200px]">
            Publishing events, approvals, and team actions will appear here in real-time.
          </p>
        </div>
      ) : (
        <div className="relative space-y-4 before:absolute before:inset-0 before:left-2 before:h-full before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
          {activities.map((act) => (
            <div key={act.id} className="relative flex items-start gap-4 pl-6">
              <span className="absolute left-0 top-1.5 h-4 w-4 rounded-full border-2 border-white bg-primary-600 dark:border-slate-900" />
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  {act.title}
                </span>
                {act.description && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {act.description}
                  </span>
                )}
                <span className="mt-0.5 text-[10px] text-slate-400">
                  {new Date(act.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
