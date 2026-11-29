'use client';

import * as React from 'react';
import { cn } from '@voxera/ui';
import { OrganizationSwitcher } from './organization-switcher';
import { WorkspaceSwitcher } from './workspace-switcher';
import { LanguageMenu, ThemeToggle } from './theme-toggle';
import { useI18n } from '../../lib/i18n/provider';
import { UserMenu } from './user-menu';
import { NotificationBell } from '../notifications/notification-bell';
import { HelpPanel } from '../help/help-panel';

export interface TopbarProps {
  onOpenMobileMenu?: () => void;
  className?: string;
}

export function Topbar({ onOpenMobileMenu, className }: TopbarProps) {
  const { t } = useI18n();
  const [helpOpen, setHelpOpen] = React.useState(false);
  const closeHelp = React.useCallback(() => setHelpOpen(false), []);
  return (
    <header className={cn("sticky top-0 z-30 flex min-h-14 w-full flex-wrap items-center justify-between gap-2 border-b border-line bg-card/80 px-3 py-2 backdrop-blur-xl sm:px-4", className)}>
      {/* Left: Mobile hamburger & Tenant Switchers */}
      <div className="flex items-center gap-3">
        {onOpenMobileMenu && (
          <button
            type="button"
            onClick={onOpenMobileMenu}
            className="rounded-lg p-1.5 text-ink/60 hover:bg-canvas md:hidden"
            aria-label={t('common.openMenu')}
          >
            <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
        )}

        <div className="hidden sm:flex items-center gap-2">
          <OrganizationSwitcher />
          <span className="text-ink/30">/</span>
          <WorkspaceSwitcher />
        </div>
      </div>

      {/* Middle: Global Search Placeholder */}
      <div className="hidden md:flex max-w-xs w-full">
        <div className="relative w-full">
          <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-ink/40">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
          <input
            type="text"
            readOnly
            placeholder={`${t('common.search')} (⌘K)`}
            onFocus={() => window.dispatchEvent(new Event('voxera-open-command'))}
            onClick={() => window.dispatchEvent(new Event('voxera-open-command'))}
            className="h-9 w-full cursor-pointer rounded-xl border border-line bg-canvas pl-9 pr-3 text-sm text-ink placeholder:text-ink/40 focus:outline-none"
          />
        </div>
      </div>

      {/* Right: Notifications, Help, Theme toggle, User profile */}
      <div className="flex items-center gap-2.5">
        <NotificationBell />

        <button
          type="button"
          className="hidden rounded-lg p-1.5 text-ink/60 hover:bg-canvas hover:text-ink sm:inline-flex"
          title={t('common.help')}
          aria-label={t('common.help')}
          aria-haspopup="dialog"
          onClick={() => setHelpOpen(true)}
        >
          <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </button>
        <HelpPanel open={helpOpen} onClose={closeHelp} />

        <LanguageMenu />
        <ThemeToggle />

        <div className="mx-1 h-4 w-px bg-line" />

        <UserMenu />
      </div>
    </header>
  );
}
