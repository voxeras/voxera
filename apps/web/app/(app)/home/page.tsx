'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { useAuthStore } from '../../../lib/auth/auth-store';
import { useTenantStore } from '../../../lib/tenant/tenant-store';
import { useDashboard } from '../../../lib/query/hooks/use-dashboard';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { KpiCard } from '../../../components/dashboard/kpi-card';
import { UpcomingPosts } from '../../../components/dashboard/upcoming-posts';
import { ActivityTimeline } from '../../../components/dashboard/activity-timeline';
import { useAuditLogs } from '../../../lib/query/hooks/use-audit';
import { OnboardingChecklist } from '../../../components/dashboard/onboarding-checklist';
import { Button, Spinner } from '@voxera/ui';
import { useI18n } from '../../../lib/i18n/provider';
import { EMPTY_LIST } from '@/lib/query/empty';

export default function HomePage() {
  const { user } = useAuthStore();
  const { activeWorkspace, activeOrganization } = useTenantStore();
  const { data: summary, isLoading, isError, error, refetch } = useDashboard();
  const { data: auditLogs = EMPTY_LIST } = useAuditLogs();
  const { t } = useI18n();
  const activities = React.useMemo(
    () =>
      auditLogs.slice(0, 8).map((entry) => ({
        id: entry.id,
        type: entry.resourceType,
        title: entry.action,
        description: entry.actor?.name || entry.actor?.email,
        timestamp: entry.createdAt,
      })),
    [auditLogs]
  );

  const greeting = React.useMemo(() => {
    const hour = new Date().getHours();
    if (hour < 12) return t('pages.morning');
    if (hour < 18) return t('pages.afternoon');
    return t('pages.evening');
  }, [t]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <p className="text-sm font-medium text-ink/60">{greeting}</p>
          <h1 className="text-3xl font-semibold tracking-tight text-ink">
            {user?.firstName || 'there'}
          </h1>
          <p className="text-sm text-ink/60">
            {activeWorkspace?.name || 'Main workspace'}
            <span className="mx-1.5 text-ink/30">·</span>
            {activeOrganization?.name || 'Organization'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href="/compose">
            <Button size="sm">+ Create post</Button>
          </Link>
          <Link href="/social">
            <Button variant="outline" size="sm">
              <T k="ui.home.channels" />
            </Button>
          </Link>
          <Link href="/analytics">
            <Button variant="outline" size="sm">
              <T k="nav.analytics" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Getting Started Interactive Checklist */}
      <OnboardingChecklist
        accountsCount={summary?.connectedAccountsCount ?? 0}
        draftsCount={summary?.draftsCount ?? 0}
        scheduledCount={summary?.scheduledTodayCount ?? 0}
      />

      {summary?.needsYou?.length ? (
        <section className="vx-card space-y-4 p-5">
          <h2 className="text-sm font-bold text-ink"><T k="ui.home.needsYou" /></h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {summary.needsYou.map((group) => (
              <div key={group.title} className="space-y-2">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink/40"><T k={group.title} /></h3>
                <ul className="space-y-1">
                  {group.items.map((item) => (
                    <li key={item.id}>
                      <Link href={item.href} className="block truncate text-sm text-ink hover:underline">
                        <T k={item.label} />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {/* Operational Summary KPI Cards */}
      {isError ? (
        <QueryErrorState error={error} what="your workspace summary" onRetry={() => refetch()} />
      ) : isLoading ? (
        <div className="vx-card flex h-32 items-center justify-center">
          <Spinner size="md" color="primary" />
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-5">
          <KpiCard
            title={t('ui.home.drafts')}
            value={summary?.draftsCount ?? 0}
            href="/planner"
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
              </svg>
            }
          />
          <KpiCard
            title={t('ui.home.inReview')}
            value={summary?.pendingApprovalsCount ?? 0}
            href="/approvals"
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
            }
          />
          <KpiCard
            title={t('ui.home.scheduledToday')}
            value={summary?.scheduledTodayCount ?? 0}
            href="/calendar"
            icon={
              <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
              </svg>
            }
          />
          <KpiCard
            title={t('ui.home.publishingErrors')}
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
            title={t('ui.home.channels')}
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
            <h3 className="text-sm font-bold text-ink">
              <T k="ui.home.upcomingScheduledPosts" />
            </h3>
            <Link href="/calendar" className="text-xs font-semibold text-primary-600 hover:text-primary-500 hover:underline">
              <T k="ui.home.openCalendar" />
            </Link>
          </div>
          <UpcomingPosts publications={summary?.upcomingPublications || []} />
        </div>

        <div>
          <ActivityTimeline activities={activities} />
        </div>
      </div>
    </div>
  );
}
