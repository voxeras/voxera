'use client';

import * as React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { LoadErrorBanner } from '../components/feedback/load-error-banner';
import { AppFeedback } from '../components/feedback/app-feedback';
import { membershipRoles } from '../lib/auth/membership-roles';
import { queryClient } from '../lib/query/query-client';
import { PermissionProvider } from '../lib/permissions/permission-provider';
import { useAuthStore } from '../lib/auth/auth-store';
import { useTenantStore } from '../lib/tenant/tenant-store';
import { authApi } from '../lib/api/auth';
import { I18nProvider, useI18n } from '../lib/i18n/provider';
import { UiTextProvider } from '@voxera/ui';
import { ErrorReporting } from '../components/observability/error-reporting';

/** Lets shared UI components (dropdowns, tabs, badges, empty states) show translated labels. */
function UiTextBridge({ children }: { children: React.ReactNode }) {
  const { t } = useI18n();
  return <UiTextProvider translate={(text) => t(text)}>{children}</UiTextProvider>;
}

type Theme = 'light' | 'dark' | 'system';
type Density = 'comfortable' | 'compact';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  density: Density;
  setTheme: (theme: Theme) => void;
  setDensity: (density: Density) => void;
  toggleTheme: () => void;
}

const ThemeContext = React.createContext<ThemeContextType | undefined>(undefined);

export function useTheme() {
  const context = React.useContext(ThemeContext);
  if (context === undefined) {
    throw new Error('useTheme must be used within a ThemeProvider');
  }
  return context;
}

function resolveDark(theme: Theme) {
  return theme === 'dark' || (theme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
}

function paintTheme(theme: Theme) {
  const dark = resolveDark(theme);
  document.documentElement.classList.toggle('dark', dark);
  document.documentElement.dataset.theme = theme;
  return dark ? 'dark' : 'light';
}

function paintDensity(density: Density) {
  document.documentElement.classList.toggle('density-compact', density === 'compact');
  document.documentElement.dataset.density = density;
}

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [theme, setThemeState] = React.useState<Theme>('system');
  const [density, setDensityState] = React.useState<Density>('comfortable');
  const [resolvedTheme, setResolvedTheme] = React.useState<'light' | 'dark'>('light');

  const setTheme = React.useCallback(
    (next: Theme, persist = true) => {
      setThemeState(next);
      localStorage.setItem('voxera-theme', next);
      setResolvedTheme(paintTheme(next) as 'light' | 'dark');
      if (!persist || !user) return;
      authApi
        .updatePreferences({ theme: next })
        .then((result) => setUser({ ...user, ...result.user, theme: next }))
        .catch(() => undefined);
    },
    [setUser, user]
  );

  const setDensity = React.useCallback(
    (next: Density, persist = true) => {
      setDensityState(next);
      localStorage.setItem('voxera-density', next);
      paintDensity(next);
      if (!persist || !user) return;
      authApi
        .updatePreferences({ density: next })
        .then((result) => setUser({ ...user, ...result.user, density: next }))
        .catch(() => undefined);
    },
    [setUser, user]
  );

  React.useEffect(() => {
    const saved = localStorage.getItem('voxera-theme');
    const initial: Theme = saved === 'light' || saved === 'dark' || saved === 'system' ? saved : 'system';
    const savedDensity = localStorage.getItem('voxera-density') === 'compact' ? 'compact' : 'comfortable';
    setThemeState(initial);
    setDensityState(savedDensity);
    setResolvedTheme(paintTheme(initial) as 'light' | 'dark');
    paintDensity(savedDensity);
  }, []);

  React.useEffect(() => {
    const fromUser = user && 'theme' in user ? user.theme : undefined;
    if (fromUser === 'light' || fromUser === 'dark' || fromUser === 'system') {
      if (fromUser !== theme) {
        setThemeState(fromUser);
        localStorage.setItem('voxera-theme', fromUser);
        setResolvedTheme(paintTheme(fromUser) as 'light' | 'dark');
      }
    }
    const fromDensity = user && 'density' in user ? user.density : undefined;
    if ((fromDensity === 'compact' || fromDensity === 'comfortable') && fromDensity !== density) {
      setDensityState(fromDensity);
      localStorage.setItem('voxera-density', fromDensity);
      paintDensity(fromDensity);
    }
  }, [user, theme, density]);

  React.useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (theme === 'system') setResolvedTheme(paintTheme('system') as 'light' | 'dark');
    };
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [theme]);

  const toggleTheme = React.useCallback(() => {
    setTheme(resolvedTheme === 'light' ? 'dark' : 'light');
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider
      value={{
        theme,
        resolvedTheme,
        density,
        setTheme: (next) => setTheme(next, true),
        setDensity: (next) => setDensity(next, true),
        toggleTheme,
      }}
    >
      {children}
    </ThemeContext.Provider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const { bootstrap } = useAuthStore();
  const { activeOrganization, activeWorkspace } = useTenantStore();

  React.useEffect(() => {
    // Silent token bootstrap on app startup
    bootstrap();
  }, [bootstrap]);

  // Reading the wrong field here once left every user (owners included) with no permissions.
  const { orgRole: effectiveOrgRole, workspaceRole: effectiveWorkspaceRole } = membershipRoles(activeOrganization, activeWorkspace);

  return (
    <ThemeProvider>
      <I18nProvider>
      <UiTextBridge>
      <QueryClientProvider client={queryClient}>
        <PermissionProvider
          orgRole={effectiveOrgRole}
          workspaceRole={effectiveWorkspaceRole}
        >
          {children}
          <LoadErrorBanner />
          <AppFeedback />
          <ErrorReporting />
        </PermissionProvider>
      </QueryClientProvider>
      </UiTextBridge>
      </I18nProvider>
    </ThemeProvider>
  );
}
