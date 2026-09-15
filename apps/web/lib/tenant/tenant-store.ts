import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Organization, Workspace } from '@voxera/types';
import { apiClient } from '../api/client';
import { queryClient } from '../query/query-client';

interface TenantState {
  activeOrganization: Organization | null;
  activeWorkspace: Workspace | null;
  availableOrganizations: Organization[];
  availableWorkspaces: Workspace[];
  isLoadingTenant: boolean;

  setActiveOrganization: (org: Organization | null) => void;
  setActiveWorkspace: (ws: Workspace | null) => void;
  setAvailableOrganizations: (orgs: Organization[]) => void;
  setAvailableWorkspaces: (workspaces: Workspace[]) => void;
  resetTenantState: () => void;
}

export const useTenantStore = create<TenantState>()(
  persist(
    (set, get) => {
      // Wire up apiClient with tenant context getter
      apiClient.configure({
        getTenantContext: () => {
          const activeOrg = get().activeOrganization;
          const activeWs = get().activeWorkspace;
          return {
            organizationId: activeOrg?._id || (activeOrg as any)?.id || null,
            workspaceId: activeWs?._id || (activeWs as any)?.id || null,
          };
        },
      });

      return {
        activeOrganization: null,
        activeWorkspace: null,
        availableOrganizations: [],
        availableWorkspaces: [],
        isLoadingTenant: false,

        setActiveOrganization: (org) => {
          const prevOrg = get().activeOrganization;
          const prevOrgId = prevOrg?._id || (prevOrg as any)?.id;
          const nextOrgId = org?._id || (org as any)?.id;
          if (prevOrgId && nextOrgId && prevOrgId !== nextOrgId) {
            queryClient.removeQueries({
              queryKey: ['organizations', prevOrgId],
              exact: false,
            });
            set({
              activeOrganization: org,
              activeWorkspace: null,
              availableWorkspaces: [],
            });
            return;
          }

          set({ activeOrganization: org });
        },

        setActiveWorkspace: (ws) => {
          const currentOrg = get().activeOrganization;
          const prevWs = get().activeWorkspace;

          if (currentOrg?._id && prevWs?._id && prevWs._id !== ws?._id) {
            // Invalidate previous workspace data
            queryClient.removeQueries({
              queryKey: ['organizations', currentOrg._id, 'workspaces', prevWs._id],
              exact: false,
            });
          }

          set({ activeWorkspace: ws });
        },

        setAvailableOrganizations: (orgs) => {
          set({ availableOrganizations: orgs });
        },

        setAvailableWorkspaces: (workspaces) => {
          set({ availableWorkspaces: workspaces });
        },

        resetTenantState: () => {
          const prevOrg = get().activeOrganization;
          if (prevOrg?._id) {
            queryClient.removeQueries({
              queryKey: ['organizations', prevOrg._id],
              exact: false,
            });
          }
          set({
            activeOrganization: null,
            activeWorkspace: null,
            availableOrganizations: [],
            availableWorkspaces: [],
          });
        },
      };
    },
    {
      name: 'voxera-tenant-storage',
      partialize: (state) => ({
        activeOrganization: state.activeOrganization,
        activeWorkspace: state.activeWorkspace,
      }),
    }
  )
);

