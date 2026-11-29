'use client';

import * as React from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './sidebar';
import { Topbar } from './topbar';
import { Drawer, cn } from '@voxera/ui';
import { OrganizationSwitcher } from './organization-switcher';
import { WorkspaceSwitcher } from './workspace-switcher';
import { ErrorBoundary } from '../feedback/error-boundary';
import { CommandPalette } from '../command/command-palette';
import { useTheme } from '../../app/providers';
import { useI18n } from '../../lib/i18n/provider';

export interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const isCompose = pathname === '/compose';
  const [isSidebarCollapsed, setIsSidebarCollapsed] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const { density } = useTheme();
  const { t } = useI18n();

  return (
    <div className="flex h-screen w-full overflow-hidden bg-canvas text-ink">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex shrink-0">
        <Sidebar
          isCollapsed={isSidebarCollapsed}
          onToggleCollapse={() => setIsSidebarCollapsed((prev) => !prev)}
        />
      </div>

      {/* Mobile Drawer Navigation */}
      <Drawer
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        position="left"
        title={t('common.openMenu')}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 pb-4 border-b border-slate-200 dark:border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400">{t('common.tenant')}</span>
            <OrganizationSwitcher />
            <WorkspaceSwitcher />
          </div>
          <Sidebar isCollapsed={false} />
        </div>
      </Drawer>

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col overflow-hidden">
        <Topbar onOpenMobileMenu={() => setIsMobileMenuOpen(true)} />
        <main
          className={cn(
            'flex-1',
            isCompose ? 'overflow-hidden p-0' : density === 'compact' ? 'overflow-y-auto p-3 sm:p-4' : 'overflow-y-auto p-4 sm:p-6 lg:p-8'
          )}
        >
          <ErrorBoundary>
            <div className={cn(isCompose ? 'h-full w-full' : 'mx-auto w-full max-w-[1280px]')}>
              {children}
            </div>
          </ErrorBoundary>
        </main>
      </div>

      {/* Global Command Palette (⌘K) */}
      <CommandPalette />
    </div>
  );
}
