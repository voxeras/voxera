import { useQuery } from '@tanstack/react-query';
import { useTenantStore } from '../../tenant/tenant-store';
import { contentApi } from '../../api/content';
import { publicationsApi } from '../../api/publications';
import { approvalsApi } from '../../api/approvals';
import { socialApi } from '../../api/social';
import { inboxApi } from '../../api/inbox';
import { useEntitlements } from './use-entitlements';

export interface NeedsYouItem {
  id: string;
  label: string;
  href: string;
}

export interface NeedsYouGroup {
  title: string;
  items: NeedsYouItem[];
}

export interface DashboardSummary {
  draftsCount: number;
  pendingApprovalsCount: number;
  scheduledTodayCount: number;
  failedPublicationsCount: number;
  connectedAccountsCount: number;
  upcomingPublications: any[];
  pendingApprovals: any[];
  needsYou: NeedsYouGroup[];
}

function contentIdOf(publication: { contentItemId?: unknown }) {
  const value = publication.contentItemId;
  if (!value) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'object' && value && '_id' in value) return String((value as { _id?: unknown })._id || '');
  return '';
}

export function useDashboard() {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || (activeOrganization as any)?.id || '';
  const wsId = activeWorkspace?._id || (activeWorkspace as any)?.id || '';
  const { data: entitlements } = useEntitlements();
  const hasInbox = Boolean(entitlements?.features.includes('inbox'));

  return useQuery<DashboardSummary>({
    queryKey: ['dashboard', 'summary', orgId, wsId, hasInbox],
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
          needsYou: [],
        };
      }

      const [contentItems, publications, approvalRequests, accounts, inboxResult] = await Promise.all([
        // Core data must load; a failure surfaces as an error instead of a fake "all clear".
        contentApi.list(),
        publicationsApi.list(),
        approvalsApi.listRequests(),
        socialApi.listAccounts(),
        hasInbox
          ? inboxApi
              .listConversations()
              .then((rows) => ({ ok: true as const, rows }))
              .catch(() => ({ ok: false as const, rows: [] }))
          : Promise.resolve({ ok: false as const, rows: [] }),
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

      const dayAgo = now.getTime() - 24 * 60 * 60 * 1000;
      const overdueInbox = inboxResult.ok
        ? inboxResult.rows
            .filter((conversation) => {
              const row = conversation as { status?: string; dueAt?: string | null };
              if (row.status !== 'open' && row.status !== 'pending') return false;
              if (!row.dueAt) return false;
              const due = new Date(row.dueAt);
              return !Number.isNaN(due.getTime()) && due.getTime() < now.getTime();
            })
            .sort((a, b) => {
              const aDue = new Date((a as { dueAt?: string }).dueAt || 0).getTime();
              const bDue = new Date((b as { dueAt?: string }).dueAt || 0).getTime();
              return aDue - bDue;
            })
            .slice(0, 5)
            .map((conversation) => {
              const row = conversation as {
                id: string;
                customer?: { name?: string };
                lastMessageText?: string;
                lastMessage?: string;
              };
              return {
                id: row.id,
                label: row.customer?.name || row.lastMessageText || row.lastMessage || 'Inbox thread',
                href: '/inbox',
              };
            })
        : [];

      const waitingApprovals = (pendingApprovals as Array<{
        _id: string;
        requestedAt?: string | Date;
        contentItem?: { title?: string } | null;
        contentSnapshot?: { title?: string };
      }>)
        .filter((request) => {
          const requestedAt = new Date(request.requestedAt || '');
          return !Number.isNaN(requestedAt.getTime()) && requestedAt.getTime() <= dayAgo;
        })
        .sort((a, b) => new Date(a.requestedAt || 0).getTime() - new Date(b.requestedAt || 0).getTime())
        .slice(0, 5)
        .map((request) => ({
          id: String(request._id),
          label: request.contentItem?.title || request.contentSnapshot?.title || 'Approval',
          href: `/approvals/${request._id}`,
        }));

      const failedItems = [...failedPubs]
        .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
        .slice(0, 5)
        .map((publication) => {
          const contentId = contentIdOf(publication);
          return {
            id: publication._id,
            label: publication.content?.text?.trim() || 'Failed post',
            href: contentId ? `/content/${contentId}` : '/publishing',
          };
        });

      const expiredLogins = accounts
        .filter((account) => account.status === 'expired')
        .slice(0, 5)
        .map((account) => ({
          id: account._id,
          label: account.displayName || account.username || account.provider,
          href: '/social',
        }));

      const needsYou = [
        overdueInbox.length ? { title: 'Overdue inbox', items: overdueInbox } : null,
        waitingApprovals.length ? { title: 'Approvals waiting', items: waitingApprovals } : null,
        failedItems.length ? { title: 'Failed posts', items: failedItems } : null,
        expiredLogins.length ? { title: 'Expired logins', items: expiredLogins } : null,
      ].filter((group): group is NeedsYouGroup => Boolean(group));

      return {
        draftsCount: drafts.length,
        pendingApprovalsCount: pendingApprovals.length,
        scheduledTodayCount: scheduledToday.length,
        failedPublicationsCount: failedPubs.length,
        connectedAccountsCount: accounts.length,
        upcomingPublications: upcoming,
        pendingApprovals: pendingApprovals.slice(0, 5),
        needsYou,
      };
    },
    // Wait for entitlements so we never call features the plan doesn't include.
    enabled: Boolean(orgId && wsId && entitlements),
  });
}
