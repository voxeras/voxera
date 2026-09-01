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
  activities = [
    {
      id: 'act-1',
      type: 'content.created',
      title: 'New post draft created',
      description: 'Workspace campaign announcement initiated',
      timestamp: new Date(Date.now() - 1000 * 60 * 25),
    },
    {
      id: 'act-2',
      type: 'approval.requested',
      title: 'Approval requested for v1',
      description: 'Submitted to Default Workspace Approval Workflow',
      timestamp: new Date(Date.now() - 1000 * 60 * 120),
    },
    {
      id: 'act-3',
      type: 'social.connected',
      title: 'LinkedIn Company Page connected',
      description: 'Workspace credentials verified and active',
      timestamp: new Date(Date.now() - 1000 * 60 * 360),
    },
  ],
}: ActivityTimelineProps) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">
        Recent Activity Timeline
      </h3>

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
    </div>
  );
}
