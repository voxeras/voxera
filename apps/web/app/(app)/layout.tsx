'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '../../lib/auth/auth-store';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { organizationsApi } from '../../lib/api/organizations';
import { workspacesApi } from '../../lib/api/workspaces';
import { AppShell } from '../../components/layout/app-shell';
import { LoadingState } from '@voxera/ui';

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { status, isInitialized } = useAuthStore();
  const {
    activeOrganization,
    activeWorkspace,
    setActiveOrganization,
    setActiveWorkspace,
    setAvailableOrganizations,
    setAvailableWorkspaces,
  } = useTenantStore();

  const [isLoadingTenants, setIsLoadingTenants] = React.useState(false);

  // Auth Guard
  React.useEffect(() => {
    if (isInitialized && status === 'unauthenticated') {
      router.push('/login');
    }
  }, [isInitialized, status, router]);

  // Load organizations on authentication
  React.useEffect(() => {
    if (status === 'authenticated' && !activeOrganization) {
      setIsLoadingTenants(true);
      organizationsApi
        .list()
        .then((orgs) => {
          setAvailableOrganizations(orgs);
          if (orgs.length > 0) {
            setActiveOrganization(orgs[0]);
          }
        })
        .catch(() => {
          // Handled by tenant store or error boundaries
        })
        .finally(() => {
          setIsLoadingTenants(false);
        });
    }
  }, [status, activeOrganization, setActiveOrganization, setAvailableOrganizations]);

  // Load workspaces when active organization is set
  React.useEffect(() => {
    if (activeOrganization && !activeWorkspace) {
      workspacesApi
        .list()
        .then((workspaces) => {
          setAvailableWorkspaces(workspaces);
          if (workspaces.length > 0) {
            setActiveWorkspace(workspaces[0]);
          }
        })
        .catch(() => {
          // Handled by tenant store
        });
    }
  }, [activeOrganization, activeWorkspace, setActiveWorkspace, setAvailableWorkspaces]);

  if (!isInitialized || status === 'loading' || isLoadingTenants) {
    return (
      <div className="flex h-screen w-full items-center justify-center bg-slate-50 dark:bg-slate-950">
        <LoadingState message="Initializing Voxera workspace..." />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    return null; // Will redirect via useEffect
  }

  return <AppShell>{children}</AppShell>;
}
