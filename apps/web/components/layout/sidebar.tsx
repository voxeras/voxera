'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@voxera/ui';
import { usePermission } from '../../lib/permissions/use-permission';
import { useI18n } from '../../lib/i18n/provider';
import type { PlanFeature } from '@voxera/constants';
import { useEntitlements } from '../../lib/query/hooks/use-entitlements';

const NAV_KEYS: Record<string, string> = {
  Home: 'nav.home',
  Compose: 'nav.compose',
  Planner: 'nav.planner',
  Calendar: 'nav.calendar',
  'Content Library': 'nav.content',
  'Media Library': 'nav.media',
  'Publishing Queue': 'nav.publishing',
  History: 'nav.history',
  Inbox: 'nav.inbox',
  'Streams & Listening': 'nav.listening',
  Approvals: 'nav.approvals',
  Analytics: 'nav.analytics',
  Reports: 'nav.reports',
  Automations: 'nav.automations',
  'Facebook Studio': 'nav.facebook',
  'Instagram Studio': 'nav.instagram',
  'Pinterest Studio': 'nav.pinterest',
  'LinkedIn Studio': 'nav.linkedin',
  'X Studio': 'nav.x',
  'TikTok Studio': 'nav.tiktok',
  'Threads Studio': 'nav.threads',
  'YouTube Studio': 'nav.youtube',
  'Bluesky Studio': 'nav.bluesky',
  'Reddit Studio': 'nav.reddit',
  'Google Business Studio': 'nav.googleBusiness',
  'Mastodon Studio': 'nav.mastodon',
  'WhatsApp Studio': 'nav.whatsapp',
  'Telegram Studio': 'nav.telegram',
  'Social Channels': 'nav.social',
  Workspaces: 'nav.workspaces',
  'Team & Roles': 'nav.team',
  Integrations: 'nav.integrations',
  'Billing & Plans': 'nav.billing',
  Settings: 'nav.settings',
  Search: 'common.search',
  'Audit log': 'nav.audit',
  Organizations: 'nav.organizations',
  Developer: 'nav.developer',
  Webhooks: 'nav.webhooks',
  Enterprise: 'nav.enterprise',
  Dashboards: 'nav.dashboards',
  Contacts: 'nav.contacts',
  Reviews: 'nav.reviews',
  Influencers: 'nav.influencers',
  'UGC rights': 'nav.ugc',
  Competitors: 'nav.competitors',
  Advocacy: 'nav.advocacy',
  Ideas: 'nav.ideas',
  Ads: 'nav.ads',
};

const SECTION_KEYS: Record<string, string> = {
  Publish: 'section.publish',
  Engage: 'section.engage',
  Insights: 'section.insights',
  Workspace: 'section.workspace',
};

export interface NavItem {
  name: string;
  href: string;
  icon: React.ReactNode;
  permission?: string;
  badge?: string | number;
  highlight?: boolean;
}

export interface NavSection {
  title: string;
  items: NavItem[];
}

const STUDIO_HREFS = ['/facebook', '/instagram', '/pinterest', '/linkedin', '/x', '/tiktok', '/threads', '/youtube', '/bluesky', '/reddit', '/google-business', '/mastodon', '/whatsapp', '/telegram'];

/** Nav items that open a plan-gated feature; they show a lock when the plan lacks it. */
const NAV_FEATURES: Record<string, PlanFeature> = {
  '/inbox': 'inbox',
  '/inbox/contacts': 'inbox',
  '/reviews': 'inbox',
  '/influencers': 'influencers',
  '/listening': 'listening',
  '/analytics/dashboards': 'dashboards',
  '/analytics/benchmarks': 'dashboards',
  '/reports': 'reports',
  '/automations': 'automations',
  '/integrations': 'integrations',
  '/settings/developer': 'developer',
  '/settings/webhooks': 'developer',
  '/settings/enterprise': 'enterprise',
};

const PLAN_BADGES: Record<string, string> = { free: 'Free', pro: 'Pro', business: 'Business', enterprise: 'Enterprise' };

function studioAreaOpen(pathname: string) {
  return pathname === '/social' || STUDIO_HREFS.some((href) => pathname === href || pathname.startsWith(`${href}/`));
}

export interface SidebarProps {
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;
  className?: string;
}

export function Sidebar({ isCollapsed = false, onToggleCollapse, className }: SidebarProps) {
  const pathname = usePathname();
  const { hasPermission } = usePermission();
  const { t } = useI18n();
  const { data: entitlements } = useEntitlements();
  const isLocked = (href: string) => {
    const feature = NAV_FEATURES[href];
    return Boolean(feature && entitlements && !entitlements.features.includes(feature));
  };
  const [studiosForced, setStudiosForced] = React.useState<boolean | null>(null);
  React.useEffect(() => {
    setStudiosForced(null);
  }, [pathname]);
  const studiosOpen = studiosForced ?? studioAreaOpen(pathname);

  const sections: NavSection[] = [
    {
      title: 'Publish',
      items: [
        {
          name: 'Home',
          href: '/home',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
            </svg>
          ),
        },
        {
          name: 'Search',
          href: '/search',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          ),
        },
        {
          name: 'Compose',
          href: '/compose',
          permission: 'content:create',
          highlight: true,
          icon: (
            <svg className="h-4 w-4 shrink-0 text-primary-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          ),
        },
        {
          name: 'Planner',
          href: '/planner',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
            </svg>
          ),
        },
        {
          name: 'Calendar',
          href: '/calendar',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          ),
        },
        {
          name: 'Content Library',
          href: '/content',
          permission: 'content:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          ),
        },
        {
          name: 'Media Library',
          href: '/media',
          permission: 'media:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          ),
        },
        {
          name: 'Publishing Queue',
          href: '/publishing',
          permission: 'publishing:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 14l-7 7m0 0l-7-7m7 7V3" />
            </svg>
          ),
        },
        {
          name: 'History',
          href: '/history',
          permission: 'publishing:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
      ],
    },
    {
      title: 'Engage',
      items: [
        {
          name: 'Inbox',
          href: '/inbox',
          permission: 'inbox:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
            </svg>
          ),
        },
        {
          name: 'Contacts',
          href: '/inbox/contacts',
          permission: 'inbox:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-4-4h-1M9 20H4v-2a4 4 0 014-4h1m8-4a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ),
        },
        {
          name: 'Reviews',
          href: '/reviews',
          permission: 'inbox:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.48 3.5a.56.56 0 011.04 0l2.13 4.84 5.27.46a.56.56 0 01.32.98l-3.99 3.47 1.19 5.15a.56.56 0 01-.84.61L12 16.3l-4.6 2.71a.56.56 0 01-.84-.61l1.19-5.15-3.99-3.47a.56.56 0 01.32-.98l5.27-.46 2.13-4.84z" />
            </svg>
          ),
        },
        {
          name: 'Influencers',
          href: '/influencers',
          permission: 'content:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7zM19 3l.7 1.6L21.3 5.3 19.7 6 19 7.6 18.3 6 16.7 5.3 18.3 4.6z" />
            </svg>
          ),
        },
        {
          name: 'UGC rights',
          href: '/ugc',
          permission: 'listening:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          ),
        },
        {
          name: 'Streams & Listening',
          href: '/listening',
          permission: 'listening:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
            </svg>
          ),
        },
        {
          name: 'Approvals',
          href: '/approvals',
          permission: 'approvals:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
      ],
    },
    {
      title: 'Insights',
      items: [
        {
          name: 'Analytics',
          href: '/analytics',
          permission: 'analytics:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
          ),
        },
        {
          name: 'Dashboards',
          href: '/analytics/dashboards',
          permission: 'analytics:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h7v7H4V6zm9 0h7v4h-7V6zM4 15h7v3H4v-3zm9 2h7v3h-7v-3z" />
            </svg>
          ),
        },
        {
          name: 'Competitors',
          href: '/analytics/benchmarks',
          permission: 'analytics:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6" />
            </svg>
          ),
        },
        {
          name: 'Reports',
          href: '/reports',
          permission: 'reports:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          ),
        },
        {
          name: 'Automations',
          href: '/automations',
          permission: 'automations:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
          ),
        },
      ],
    },
    {
      title: 'Workspace',
      items: [
        {
          name: 'Facebook Studio',
          href: '/facebook',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z" />
            </svg>
          ),
        },
        {
          name: 'Instagram Studio',
          href: '/instagram',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <rect x="3" y="3" width="18" height="18" rx="5" strokeWidth={2} />
              <circle cx="12" cy="12" r="4" strokeWidth={2} />
            </svg>
          ),
        },
        {
          name: 'Pinterest Studio',
          href: '/pinterest',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <circle cx="12" cy="12" r="9" strokeWidth={2} />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 16v-4a2 2 0 10-2-2" />
            </svg>
          ),
        },
        {
          name: 'LinkedIn Studio',
          href: '/linkedin',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 9v10M6 6h.01M10 19v-6a2 2 0 114 0v6M18 19v-7" />
            </svg>
          ),
        },
        {
          name: 'X Studio',
          href: '/x',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 6l12 12M18 6L6 18" />
            </svg>
          ),
        },
        {
          name: 'TikTok Studio',
          href: '/tiktok',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 6a4 4 0 004 4V8M10 10v8a3 3 0 11-3-3" />
            </svg>
          ),
        },
        {
          name: 'Threads Studio',
          href: '/threads',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 12a4 4 0 118 0c0 4-4 6-8 6" />
            </svg>
          ),
        },
        {
          name: 'YouTube Studio',
          href: '/youtube',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          ),
        },
        {
          name: 'Bluesky Studio',
          href: '/bluesky',
          permission: 'social_accounts:read',
          icon: <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth={2} /></svg>,
        },
        {
          name: 'Reddit Studio',
          href: '/reddit',
          permission: 'social_accounts:read',
          icon: <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth={2} /></svg>,
        },
        {
          name: 'Google Business Studio',
          href: '/google-business',
          permission: 'social_accounts:read',
          icon: <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth={2} /></svg>,
        },
        {
          name: 'Mastodon Studio',
          href: '/mastodon',
          permission: 'social_accounts:read',
          icon: <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth={2} /></svg>,
        },
        {
          name: 'WhatsApp Studio',
          href: '/whatsapp',
          permission: 'social_accounts:read',
          icon: <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth={2} /></svg>,
        },
        {
          name: 'Telegram Studio',
          href: '/telegram',
          permission: 'social_accounts:read',
          icon: <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><circle cx="12" cy="12" r="9" strokeWidth={2} /></svg>,
        },
        {
          name: 'Social Channels',
          href: '/social',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </svg>
          ),
        },
        {
          name: 'Workspaces',
          href: '/workspaces',
          permission: 'workspaces:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
          ),
        },
        {
          name: 'Team & Roles',
          href: '/team',
          permission: 'members:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ),
        },
        {
          name: 'Advocacy',
          href: '/advocacy',
          permission: 'content:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a4 4 0 00-4-4h-1M9 20H4v-2a4 4 0 014-4h1m8-4a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ),
        },
        {
          name: 'Ideas',
          href: '/ideas',
          permission: 'content:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m8-9h1M3 12H2m15.364 6.364l.707.707M6.343 6.343l-.707-.707m12.728 0l.707-.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          ),
        },
        {
          name: 'Ads',
          href: '/ads',
          permission: 'social_accounts:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 3.055A9.001 9.001 0 1020.945 13H11V3.055z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.488 9H15V3.512A9.025 9.025 0 0120.488 9z" />
            </svg>
          ),
        },
        {
          name: 'Integrations',
          href: '/integrations',
          permission: 'integrations:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 4a2 2 0 114 0v1a1 1 0 001 1h3a1 1 0 011 1v3a1 1 0 01-1 1h-1a2 2 0 100 4h1a1 1 0 011 1v3a1 1 0 01-1 1h-3a1 1 0 01-1-1v-1a2 2 0 10-4 0v1a1 1 0 01-1 1H7a1 1 0 01-1-1v-3a1 1 0 00-1-1H4a2 2 0 110-4h1a1 1 0 001-1V7a1 1 0 011-1h3a1 1 0 001-1V4z" />
            </svg>
          ),
        },
        {
          name: 'Billing & Plans',
          href: '/settings/billing',
          permission: 'billing:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
            </svg>
          ),
        },
        {
          name: 'Organizations',
          href: '/organizations',
          permission: 'organizations:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16" />
            </svg>
          ),
        },
        {
          name: 'Audit log',
          href: '/audit',
          permission: 'audit_logs:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6M7 4h10a2 2 0 012 2v14l-3-2-3 2-3-2-3 2V6a2 2 0 012-2z" />
            </svg>
          ),
        },
        {
          name: 'Developer',
          href: '/settings/developer',
          permission: 'developer:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 9l3 3-3 3m5 0h3" />
            </svg>
          ),
        },
        {
          name: 'Webhooks',
          href: '/settings/webhooks',
          permission: 'developer:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656" />
            </svg>
          ),
        },
        {
          name: 'Enterprise',
          href: '/settings/enterprise',
          permission: 'settings:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 11c1.657 0 3-1.343 3-3S13.657 5 12 5 9 6.343 9 8s1.343 3 3 3z" />
            </svg>
          ),
        },
        {
          name: 'Settings',
          href: '/settings',
          permission: 'settings:read',
          icon: (
            <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          ),
        },
      ],
    },
  ];

  const renderLink = (item: NavItem, nested = false) => {
    const label = t(NAV_KEYS[item.name] || item.name);
    const active = pathname === item.href || (item.href !== '/home' && pathname.startsWith(`${item.href}/`));
    const locked = isLocked(item.href);
    return (
      <Link
        href={item.href}
        title={isCollapsed ? label : locked ? 'Not included in your plan' : undefined}
        aria-label={locked ? `${label} (upgrade required)` : undefined}
        className={cn(
          'group relative flex min-w-0 flex-1 items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition-all duration-150',
          active
            ? 'bg-indigo-50 text-indigo-950 shadow-xs dark:bg-indigo-500/15 dark:text-white'
            : 'text-ink/70 hover:bg-canvas hover:text-ink',
          item.highlight && !active && 'text-indigo-600 dark:text-indigo-400',
          isCollapsed && 'justify-center px-2',
          nested && !isCollapsed && 'pl-8'
        )}
      >
        {active && (
          <span className="absolute left-1 top-2 bottom-2 w-0.5 rounded-full bg-indigo-500" />
        )}
        <span className={cn('transition-colors', active ? 'text-indigo-600 dark:text-indigo-300' : 'text-ink/40 group-hover:text-ink/70')}>
          {item.icon}
        </span>
        {!isCollapsed && <span className="min-w-0 truncate">{label}</span>}
        {!isCollapsed && item.badge && !locked && (
          <span className="ml-auto rounded-full bg-canvas px-1.5 py-0.2 text-[10px] font-bold text-ink">
            {item.badge}
          </span>
        )}
        {!isCollapsed && locked && (
          <svg aria-hidden className="ml-auto h-3.5 w-3.5 shrink-0 text-ink/35" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}>
            <rect x="4" y="11" width="16" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
        )}
      </Link>
    );
  };

  const renderNavList = (items: NavItem[]) => {
    const studios = items.filter((item) => STUDIO_HREFS.includes(item.href) && (!item.permission || hasPermission(item.permission)));
    return items
      .filter((item) => !STUDIO_HREFS.includes(item.href))
      .filter((item) => !item.permission || hasPermission(item.permission))
      .map((item) => {
        if (item.href !== '/social' || studios.length === 0) {
          return <div key={item.href}>{renderLink(item)}</div>;
        }
        return (
          <div key={item.href} className="space-y-0.5">
            <div className="flex items-center gap-0.5">
              {renderLink(item)}
              {!isCollapsed && (
                <button
                  type="button"
                  aria-expanded={studiosOpen}
                  aria-label={t('ui.layoutSidebar.studios')}
                  onClick={() => setStudiosForced(!studiosOpen)}
                  className="rounded-lg p-1.5 text-ink/40 hover:bg-canvas hover:text-ink"
                >
                  <svg className={cn('h-3.5 w-3.5 transition', studiosOpen && 'rotate-90')} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                </button>
              )}
            </div>
            {studiosOpen ? (
              <div className="space-y-0.5">
                {!isCollapsed && (
                  <div className="px-8 pb-0.5 pt-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/40">
                    <T k="ui.layoutSidebar.studios" />
                  </div>
                )}
                {studios.map((studio) => (
                  <div key={studio.href}>{renderLink(studio, true)}</div>
                ))}
              </div>
            ) : null}
          </div>
        );
      });
  };

  return (
    <aside
      className={cn(
        'flex h-full flex-col border-r border-line bg-card/95 backdrop-blur-xl transition-all duration-200',
        isCollapsed ? 'w-16' : 'w-64',
        className
      )}
    >
      {/* Brand Header */}
      <div className="flex h-14 items-center justify-between border-b border-line px-4">
        <Link href="/home" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-indigo-600 text-xs font-semibold text-white shadow-sm shadow-indigo-600/30">
            V
          </div>
          {!isCollapsed && (
            <div className="flex items-center gap-1.5">
              <span className="text-sm font-semibold tracking-tight text-ink">
                {'Voxera'}
              </span>
              {entitlements && (
                <span className="rounded-full bg-indigo-500/10 border border-indigo-500/20 px-1.5 py-0.2 text-[9px] font-extrabold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                  {PLAN_BADGES[entitlements.planSlug] ?? entitlements.planName}
                </span>
              )}
            </div>
          )}
        </Link>
        {onToggleCollapse && (
          <button
            type="button"
            onClick={onToggleCollapse}
            className="rounded-lg p-1 text-ink/40 hover:bg-canvas hover:text-ink transition-colors"
            aria-label={isCollapsed ? t('common.expand') : t('common.collapse')}
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={isCollapsed ? 'M13 5l7 7-7 7M5 5l7 7-7 7' : 'M11 19l-7-7 7-7m8 14l-7-7 7-7'} />
            </svg>
          </button>
        )}
      </div>

      {/* Quick Action Compose */}
      {!isCollapsed && (
        <div className="px-3 pt-3 pb-1">
          <Link
            href="/compose"
            className="flex items-center justify-center gap-2 w-full py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-[13px] font-semibold shadow-sm shadow-indigo-600/25 transition active:scale-[0.98]"
          >
            <span className="text-sm">+</span>
            <span className="truncate">{t('common.createPost')}</span>
          </Link>
        </div>
      )}

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
        {sections.map((section) => {
          const visibleItems = section.items.filter((item) => !item.permission || hasPermission(item.permission));
          if (visibleItems.length === 0) return null;

          return (
            <div key={section.title}>
              {!isCollapsed && (
                <div className="px-2.5 pb-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-ink/40">
                  {t(SECTION_KEYS[section.title] || section.title)}
                </div>
              )}
              <nav className="space-y-0.5">{renderNavList(section.items)}</nav>
            </div>
          );
        })}
      </div>
    </aside>
  );
}
