import { useQuery } from '@tanstack/react-query';
import { useTenantStore } from '../../tenant/tenant-store';
import { contentApi } from '../../api/content';
import { publicationsApi } from '../../api/publications';
import { approvalsApi } from '../../api/approvals';
import { socialApi } from '../../api/social';

export interface DashboardSummary {
  draftsCount: number;
  pendingApprovalsCount: number;
  scheduledTodayCount: number;
  failedPublicationsCount: number;
  connectedAccountsCount: number;
  upcomingPublications: any[];
  pendingApprovals: any[];
}

export function useDashboard() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || (activeOrganization as any)?.id || '';
  const wsId = activeWorkspace?._id || (activeWorkspace as any)?.id || '';

  return useQuery<DashboardSummary>({
    queryKey: ['dashboard', 'summary', orgId, wsId],
    queryFn: async () => {
      if (!orgId || !wsId) {
        return {
          draftsCount: 0,
          pendingApprovalsCount: 0,
          scheduledTodayCount: 0,
          failedPublicationsCount: 0,
          connectedAccountsCount: 0,
          upcomingPublications: [],
          pendingApprovals: [],
        };
      }

      // Concurrently query content, publications, approvals, and social accounts
      const [contentItems, publications, approvalRequests, accounts] = await Promise.all([
        contentApi.list().catch(() => []),
        publicationsApi.list().catch(() => []),
        approvalsApi.listRequests().catch(() => []),
        socialApi.listAccounts().catch(() => []),
      ]);

      const now = new Date();
      const endOfDay = new Date();
      endOfDay.setHours(23, 59, 59, 999);

      const scheduledToday = publications.filter((p) => {
        if (p.status !== 'scheduled' || !p.scheduledAtUtc) return false;
        const pubDate = new Date(p.scheduledAtUtc);
        return pubDate >= now && pubDate <= endOfDay;
      });

      const failedPubs = publications.filter((p: any) => p.status === 'failed');
      const drafts = contentItems.filter((c: any) => c.status === 'draft');
      const pendingApprovals = approvalRequests.filter((r: any) => r.status === 'pending');

      const upcoming = publications
        .filter((p: any) => p.status === 'scheduled' || p.status === 'ready' || p.status === 'publishing')
        .sort((a, b) => {
          const aTime = a.scheduledAtUtc ? new Date(a.scheduledAtUtc).getTime() : 0;
          const bTime = b.scheduledAtUtc ? new Date(b.scheduledAtUtc).getTime() : 0;
          return aTime - bTime;
        })
        .slice(0, 5);

      return {
        draftsCount: drafts.length,
        pendingApprovalsCount: pendingApprovals.length,
        scheduledTodayCount: scheduledToday.length,
        failedPublicationsCount: failedPubs.length,
        connectedAccountsCount: accounts.length,
        upcomingPublications: upcoming,
        pendingApprovals: pendingApprovals.slice(0, 5),
      };
    },
    enabled: Boolean(orgId && wsId),
  });
}
