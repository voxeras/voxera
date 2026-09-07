'use client';

import * as React from 'react';
import { QueryClientProvider } from '@tanstack/react-query';
import { queryClient } from '../lib/query/query-client';
import { PermissionProvider } from '../lib/permissions/permission-provider';
import { useAuthStore } from '../lib/auth/auth-store';
import { useTenantStore } from '../lib/tenant/tenant-store';

type Theme = 'light' | 'dark' | 'system';

interface ThemeContextType {
  theme: Theme;
  resolvedTheme: 'light' | 'dark';
  setTheme: (theme: Theme) => void;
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

function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = React.useState<Theme>('system');
  const [resolvedTheme, setResolvedTheme] = React.useState<'light' | 'dark'>('light');

  React.useEffect(() => {
    const savedTheme = (localStorage.getItem('voxera-theme') as Theme) || 'system';
    setThemeState(savedTheme);

    const updateResolved = () => {
      const isDark =
        savedTheme === 'dark' ||
        (savedTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
      setResolvedTheme(isDark ? 'dark' : 'light');
      document.documentElement.classList.toggle('dark', isDark);
    };

    updateResolved();

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => {
      if (theme === 'system') {
        updateResolved();
      }
    };

    mediaQuery.addEventListener('change', handleChange);
    return () => mediaQuery.removeEventListener('change', handleChange);
  }, [theme]);

  const setTheme = React.useCallback((newTheme: Theme) => {
    setThemeState(newTheme);
    localStorage.setItem('voxera-theme', newTheme);
    const isDark =
      newTheme === 'dark' ||
      (newTheme === 'system' && window.matchMedia('(prefers-color-scheme: dark)').matches);
    setResolvedTheme(isDark ? 'dark' : 'light');
    document.documentElement.classList.toggle('dark', isDark);
  }, []);

  const toggleTheme = React.useCallback(() => {
    setTheme(resolvedTheme === 'light' ? 'dark' : 'light');
  }, [resolvedTheme, setTheme]);

  return (
    <ThemeContext.Provider value={{ theme, resolvedTheme, setTheme, toggleTheme }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  const { bootstrap, status, user } = useAuthStore();
  const { activeOrganization, activeWorkspace } = useTenantStore();

  React.useEffect(() => {
    // Silent token bootstrap on app startup
    bootstrap();
  }, [bootstrap]);

  // Provide owner/admin permissions when authenticated to enable full tool access
  const effectiveOrgRole = (activeOrganization as any)?.role || (status === 'authenticated' || user ? 'owner' : null);
  const effectiveWorkspaceRole = (activeWorkspace as any)?.role || (status === 'authenticated' || user ? 'admin' : null);

  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <PermissionProvider
          orgRole={effectiveOrgRole}
          workspaceRole={effectiveWorkspaceRole}
        >
          {children}
        </PermissionProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
