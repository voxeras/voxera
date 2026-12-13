'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../lib/auth/auth-store';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { organizationsApi } from '../../lib/api/organizations';
import { workspacesApi } from '../../lib/api/workspaces';
import { AppShell } from '../../components/layout/app-shell';
import { LoadingState } from '@voxera/ui';
import { useI18n } from '../../lib/i18n/provider';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  const router = useRouter();
  const { status, isInitialized, user } = useAuthStore();
  const {
    activeOrganization,
    activeWorkspace,
    setActiveOrganization,
    setActiveWorkspace,
    setAvailableOrganizations,
    setAvailableWorkspaces,
  } = useTenantStore();

  const [isLoadingTenants, setIsLoadingTenants] = React.useState(false);

  // Auth & Onboarding Guard
  React.useEffect(() => {
    if (isInitialized) {
      if (status === 'unauthenticated') {
        router.push('/login');
      } else if (status === 'authenticated' && user && user.onboardingCompleted === false) {
        router.push('/onboarding');
      }
    }
  }, [isInitialized, status, user, router]);

  // Load organizations on authentication
  React.useEffect(() => {
    if (status === 'authenticated' && isInitialized) {
      if (!activeOrganization) {
        setIsLoadingTenants(true);
      }
      organizationsApi
        .list()
        .then((orgs) => {
          setAvailableOrganizations(orgs);
          if (orgs.length > 0) {
            const currentOrgId = activeOrganization?._id || (activeOrganization as any)?.id;
            const matchedOrg = orgs.find((o) => (o._id || (o as any).id) === currentOrgId);
            if (!activeOrganization || !matchedOrg) {
              setActiveOrganization(orgs[0]);
            } else {
              setActiveOrganization(matchedOrg);
            }
          }
        })
        .catch(() => {
          // Handled by tenant store or error boundaries
        })
        .finally(() => {
          setIsLoadingTenants(false);
        });
    }
  }, [status, isInitialized]);

  // Load workspaces when active organization is set
  const activeOrgId = activeOrganization?._id || (activeOrganization as any)?.id;
  React.useEffect(() => {
    if (activeOrgId) {
      workspacesApi
        .list()
        .then((workspaces) => {
          setAvailableWorkspaces(workspaces);
          if (workspaces.length > 0) {
            const currentWsId = activeWorkspace?._id || (activeWorkspace as any)?.id;
            const matchedWs = workspaces.find((w) => (w._id || (w as any).id) === currentWsId);
            if (!activeWorkspace || !matchedWs) {
              setActiveWorkspace(workspaces[0]);
            } else {
              setActiveWorkspace(matchedWs);
            }
          }
        })
        .catch(() => {
          // Handled by tenant store
        });
    }
  }, [activeOrgId]);

  if (!isInitialized || status === 'loading' || isLoadingTenants) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-50 dark:bg-slate-950">
        <LoadingState message={t('app.initializingVoxeraWorkspace')} />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return null; // Will redirect via useEffect
  }

  return <AppShell>{children}</AppShell>;
}
