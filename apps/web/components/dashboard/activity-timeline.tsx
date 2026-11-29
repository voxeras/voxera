'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { fmt } from '../../lib/i18n/format';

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
    <div className="vx-card p-5">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-sm font-bold text-ink">
          <T k="ui.dashboardActivityTimeline.activityTimeline" />
        </h3>
        {activities.length > 0 ? (
          <span className="text-[10px] font-medium text-ink/40"><T k="ui.dashboardActivityTimeline.recent" /></span>
        ) : null}
      </div>

      {activities.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-8 text-center">
          <div className="mb-2 flex h-9 w-9 items-center justify-center rounded-xl bg-canvas text-ink/40">
            <svg className="h-4.5 w-4.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <p className="text-xs font-medium text-ink"><T k="ui.dashboardActivityTimeline.noRecentActivity" /></p>
          <p className="mt-0.5 max-w-[200px] text-[11px] text-ink/40">
            <T k="ui.dashboardActivityTimeline.publishingEventsApprovalsAndTeam" />
          </p>
        </div>
      ) : (
        <div className="relative space-y-4 before:absolute before:inset-0 before:left-2 before:h-full before:w-0.5 before:bg-slate-200 dark:before:bg-slate-800">
          {activities.map((act) => (
            <div key={act.id} className="relative flex items-start gap-4 pl-6">
              <span className="absolute left-0 top-1.5 h-4 w-4 rounded-full border-2 border-white bg-primary-600 dark:border-slate-900" />
              <div className="flex flex-col">
                <span className="text-xs font-semibold text-slate-900 dark:text-white">
                  <T k={act.title} />
                </span>
                {act.description && (
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    <T k={act.description} />
                  </span>
                )}
                <span className="mt-0.5 text-[10px] text-slate-400">
                  {fmt.time(act.timestamp)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
