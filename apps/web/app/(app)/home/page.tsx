'use client';

import * as React from 'react';
import Link from 'next/link';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { useDashboard } from '../../../lib/query/hooks/use-dashboard';
import { KpiCard } from '../../../components/dashboard/kpi-card';
import { UpcomingPosts } from '../../../components/dashboard/upcoming-posts';
import { ActivityTimeline } from '../../../components/dashboard/activity-timeline';
import { OnboardingChecklist } from '../../../components/dashboard/onboarding-checklist';
import { Button, Spinner } from '@voxera/ui';

export default function HomePage() {
  const { user } = useAuthStore();
  const { activeWorkspace, activeOrganization } = useTenantStore();
  const { data: summary, isLoading } = useDashboard();

  const greeting = React.useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  }, []);

  return (
    <div className="space-y-6">
      {/* Executive Command Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-indigo-500/20 bg-gradient-to-r from-slate-900 via-indigo-950/60 to-slate-900 p-6 sm:p-8 shadow-xl text-white">
        <div className="absolute top-0 right-0 -mt-8 -mr-8 h-48 w-48 rounded-full bg-indigo-500/20 blur-3xl pointer-events-none" />
        <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 rounded-full bg-indigo-500/10 border border-indigo-500/30 px-3 py-1 text-[11px] font-bold text-indigo-300">
              <span className="h-1.5 w-1.5 rounded-full bg-indigo-400 animate-pulse" />
              <span>Executive Command Center</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
              {greeting}, {user?.firstName || 'Creator'} 👋
            </h1>
            <p className="text-xs text-slate-300">
              Active Workspace: <span className="font-bold text-white">{activeWorkspace?.name || 'Main Workspace'}</span> &bull; {activeOrganization?.name || 'Organization'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Link href="/compose">
              <Button size="sm" className="bg-gradient-to-r from-indigo-500 to-purple-600 hover:from-indigo-400 hover:to-purple-500 text-white font-bold shadow-lg shadow-indigo-500/30 rounded-xl text-xs h-9 px-4">
                + Create Post
              </Button>
            </Link>
            <Link href="/social">
              <Button variant="outline" size="sm" className="border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold rounded-xl h-9">
                Manage Channels
              </Button>
            </Link>
            <Link href="/analytics">
              <Button variant="outline" size="sm" className="border-white/10 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold rounded-xl h-9">
                View Analytics
              </Button>
            </Link>
          </div>
        </div>
      </div>

      {/* Getting Started Interactive Checklist */}
      <OnboardingChecklist
        accountsCount={summary?.connectedAccountsCount ?? 0}
        draftsCount={summary?.draftsCount ?? 0}
        scheduledCount={summary?.scheduledTodayCount ?? 0}
      />

      {/* Operational Summary KPI Cards */}
      {isLoading ? (
        <div className="flex h-32 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="md" color="primary" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <KpiCard
            title="Drafts"
            value={summary?.draftsCount ?? 0}
            href="/planner"
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            }
          />
          <KpiCard
            title="In Review"
            value={summary?.pendingApprovalsCount ?? 0}
            href="/approvals"
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
          <KpiCard
            title="Scheduled Today"
            value={summary?.scheduledTodayCount ?? 0}
            href="/calendar"
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            }
          />
          <KpiCard
            title="Publishing Errors"
            value={summary?.failedPublicationsCount ?? 0}
            href="/publishing"
            variant={summary?.failedPublicationsCount ? 'error' : 'default'}
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
          <KpiCard
            title="Channels"
            value={summary?.connectedAccountsCount ?? 0}
            href="/social"
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
              </svg>
            }
          />
        </div>
      )}

      {/* Main Grid: Upcoming Schedule & Activity Timeline */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              Upcoming Scheduled Posts
            </h3>
            <Link href="/calendar" className="text-xs font-semibold text-primary-600 hover:text-primary-500 hover:underline">
              Open Calendar →
            </Link>
          </div>
          <UpcomingPosts publications={summary?.upcomingPublications || []} />
        </div>

        <div>
          <ActivityTimeline />
        </div>
      </div>
    </div>
  );
}
