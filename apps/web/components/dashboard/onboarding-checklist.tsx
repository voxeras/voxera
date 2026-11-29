'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { useAuthStore } from '../../lib/auth/auth-store';
import { authApi } from '../../lib/api/auth';
import { Button } from '@voxera/ui';

interface OnboardingChecklistProps {
  accountsCount: number;
  draftsCount: number;
  scheduledCount: number;
  membersCount?: number;
}

export function OnboardingChecklist({
  accountsCount,
  draftsCount,
  scheduledCount,
  membersCount = 1,
}: OnboardingChecklistProps) {
  const { user, setUser } = useAuthStore();
  const [isDismissing, setIsDismissing] = React.useState(false);
  const [isCollapsed, setIsCollapsed] = React.useState(false);

  // If dismissed by user, don't show
  if (user?.checklistDismissed) {
    return null;
  }

  const items = [
    {
      id: 'connect_channel',
      title: 'Connect your first social channel',
      desc: 'Link YouTube, Instagram, LinkedIn, or X to schedule posts and collect metrics.',
      completed: accountsCount > 0,
      href: '/social',
      actionText: 'Connect Channel',
      icon: (
        <svg className="h-5 w-5 text-red-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
        </svg>
      ),
    },
    {
      id: 'create_post',
      title: 'Create or schedule your first post',
      desc: 'Use AI writer or upload custom media to craft a high-impact post.',
      completed: draftsCount > 0 || scheduledCount > 0,
      href: '/compose',
      actionText: 'Create Post',
      icon: (
        <svg className="h-5 w-5 text-purple-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
    },
    {
      id: 'invite_team',
      title: 'Invite team members to collaborate',
      desc: 'Add teammates with customizable roles (Manager, Editor, Contributor, Viewer).',
      completed: membersCount > 1,
      href: '/settings/organization/members',
      actionText: 'Invite Team',
      icon: (
        <svg className="h-5 w-5 text-blue-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z" />
        </svg>
      ),
    },
    {
      id: 'view_analytics',
      title: 'Explore analytics & performance insights',
      desc: 'Track reach, engagement rate, top-performing videos, and audience growth.',
      completed: false,
      href: '/analytics',
      actionText: 'View Analytics',
      icon: (
        <svg className="h-5 w-5 text-emerald-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
        </svg>
      ),
    },
  ];

  const completedCount = items.filter((item) => item.completed).length;
  const progressPercent = Math.round((completedCount / items.length) * 100);
  const isAllComplete = completedCount === items.length;

  const handleDismiss = async () => {
    setIsDismissing(true);
    try {
      const res = await authApi.updateChecklist({ dismissed: true });
      if (res?.user) setUser(res.user);
    } catch {
      if (user) setUser({ ...user, checklistDismissed: true });
    } finally {
      setIsDismissing(false);
    }
  };

  return (
    <div className="rounded-3xl border border-slate-200/90 bg-gradient-to-r from-white via-slate-50 to-primary-50/20 p-5 sm:p-6 shadow-sm dark:border-slate-800/90 dark:bg-gradient-to-r dark:from-slate-900 dark:via-slate-900 dark:to-primary-950/20">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="h-10 w-10 rounded-2xl bg-gradient-to-tr from-primary-500 to-indigo-600 text-white flex items-center justify-center text-lg shadow-md shadow-primary-500/25">
            ✨
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-base font-semibold tracking-tight text-slate-900 dark:text-white">
                <T k="ui.dashboardOnboardingChecklist.gettingStartedWithVoxera" />
              </h3>
              <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-primary-100 text-primary-700 dark:bg-primary-950 dark:text-primary-300">
                {completedCount} of {items.length} completed ({progressPercent}%)
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              <T k="ui.dashboardOnboardingChecklist.followTheseRecommendedMilestonesTo" />
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="text-xs text-slate-500"
          >
            {isCollapsed ? 'Show Checklist ↓' : 'Collapse ↑'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            disabled={isDismissing}
            className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
          >
            <T k="ui.dashboardOnboardingChecklist.dismiss" />
          </Button>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="mt-4 h-2 w-full bg-slate-200/80 dark:bg-slate-800 rounded-full overflow-hidden">
        <div
          className="h-full bg-gradient-to-r from-primary-500 to-emerald-500 rounded-full transition-all duration-500 ease-out"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      {/* Collapsible Checklist Items */}
      {!isCollapsed && (
        <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((item) => (
            <div
              key={item.id}
              className={`p-4 rounded-2xl border transition-all flex items-start justify-between gap-3 ${
                item.completed
                  ? 'border-emerald-200 bg-emerald-50/40 dark:border-emerald-950/60 dark:bg-emerald-950/20'
                  : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/80 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-0.5 h-6 w-6 rounded-full flex items-center justify-center text-xs font-bold shrink-0 transition-colors ${
                    item.completed
                      ? 'bg-emerald-500 text-white shadow-xs'
                      : 'border-2 border-slate-300 dark:border-slate-700 text-slate-400'
                  }`}
                >
                  {item.completed ? '✓' : ''}
                </div>
                <div>
                  <h4
                    className={`text-xs font-bold ${
                      item.completed
                        ? 'text-emerald-900 dark:text-emerald-300 line-through opacity-80'
                        : 'text-slate-900 dark:text-white'
                    }`}
                  >
                    <T k={item.title} />
                  </h4>
                  <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>

              <div className="shrink-0">
                {item.completed ? (
                  <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">
                    <T k="ui.dashboardOnboardingChecklist.completed" />
                  </span>
                ) : (
                  <Link href={item.href}>
                    <Button variant="outline" size="sm" className="text-xs font-semibold shadow-xs">
                      {item.actionText} →
                    </Button>
                  </Link>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Celebration Banner when 100% */}
      {isAllComplete && !isCollapsed && (
        <div className="mt-4 p-3.5 rounded-2xl bg-emerald-500 text-white flex items-center justify-between shadow-md shadow-emerald-500/20">
          <div className="flex items-center gap-2.5 text-xs font-bold">
            <span className="text-base">🎉</span>
            <span><T k="ui.dashboardOnboardingChecklist.amazingJobYouHaveCompleted" /></span>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleDismiss}
            className="text-white hover:bg-emerald-600 text-xs font-bold"
          >
            <T k="ui.dashboardOnboardingChecklist.hideBanner" />
          </Button>
        </div>
      )}
    </div>
  );
}
