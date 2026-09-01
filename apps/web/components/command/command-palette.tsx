'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, SearchInput } from '@voxera/ui';
import { useTenantStore } from '../../lib/tenant/tenant-store';

export interface CommandItem {
  id: string;
  category: 'Navigation' | 'Actions' | 'Workspaces' | 'Content';
  title: string;
  subtitle?: string;
  shortcut?: string;
  onSelect: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const [isOpen, setIsOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const { availableWorkspaces, setActiveWorkspace } = useTenantStore();

  // Keyboard shortcut listener: ⌘K or Ctrl+K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const commands: CommandItem[] = React.useMemo(() => {
    const baseNav: CommandItem[] = [
      { id: 'nav-home', category: 'Navigation', title: 'Dashboard Overview', subtitle: 'View performance overview', onSelect: () => router.push('/app/home') },
      { id: 'nav-planner', category: 'Navigation', title: 'Content Planner', subtitle: 'View publishing schedule', onSelect: () => router.push('/app/planner') },
      { id: 'nav-calendar', category: 'Navigation', title: 'Publishing Calendar', subtitle: 'Month & week views', onSelect: () => router.push('/app/calendar') },
      { id: 'nav-content', category: 'Navigation', title: 'Content Library', subtitle: 'Assets and version history', onSelect: () => router.push('/app/content') },
      { id: 'nav-media', category: 'Navigation', title: 'Media Manager', subtitle: 'Direct S3 asset library', onSelect: () => router.push('/app/media') },
      { id: 'nav-inbox', category: 'Navigation', title: 'Unified Inbox', subtitle: 'Customer engagement & messages', onSelect: () => router.push('/app/inbox') },
      { id: 'nav-analytics', category: 'Navigation', title: 'Analytics & Intelligence', subtitle: 'Performance charts & KPIs', onSelect: () => router.push('/app/analytics') },
      { id: 'nav-reports', category: 'Navigation', title: 'Reporting & BI', subtitle: 'Custom report builder', onSelect: () => router.push('/app/reports') },
      { id: 'nav-automations', category: 'Navigation', title: 'Automations', subtitle: 'Workflow builder', onSelect: () => router.push('/app/automations') },
      { id: 'nav-listening', category: 'Navigation', title: 'Social Listening', subtitle: 'Brand mentions & sentiment', onSelect: () => router.push('/app/listening') },
      { id: 'nav-team', category: 'Navigation', title: 'Team & Members', subtitle: 'Organization directory', onSelect: () => router.push('/app/team') },
      { id: 'nav-settings', category: 'Navigation', title: 'Account Settings', subtitle: 'Profile, security, preferences', onSelect: () => router.push('/app/settings/profile') },
    ];

    const actions: CommandItem[] = [
      { id: 'act-compose', category: 'Actions', title: 'New Post (Universal Composer)', subtitle: 'Create content for all channels', shortcut: 'C', onSelect: () => router.push('/app/compose') },
      { id: 'act-search', category: 'Actions', title: 'Global Deep Search', subtitle: 'Search posts, media, accounts', shortcut: 'S', onSelect: () => router.push('/app/search') },
    ];

    const workspaceItems: CommandItem[] = availableWorkspaces.map((ws) => ({
      id: `ws-${ws._id}`,
      category: 'Workspaces',
      title: `Switch to: ${ws.name}`,
      subtitle: `Slug: ${ws.slug}`,
      onSelect: () => {
        setActiveWorkspace(ws);
        router.push('/app/home');
      },
    }));

    return [...actions, ...baseNav, ...workspaceItems];
  }, [router, availableWorkspaces, setActiveWorkspace]);

  const filteredCommands = React.useMemo(() => {
    if (!search.trim()) return commands;
    const q = search.toLowerCase();
    return commands.filter(
      (c) => c.title.toLowerCase().includes(q) || (c.subtitle && c.subtitle.toLowerCase().includes(q))
    );
  }, [commands, search]);

  const categories = Array.from(new Set(filteredCommands.map((c) => c.category)));

  const handleSelect = (item: CommandItem) => {
    setIsOpen(false);
    setSearch('');
    item.onSelect();
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
      title="Quick Command & Search"
      maxWidth="md"
    >
      <div className="space-y-4 pt-2">
        <SearchInput
          placeholder="Type a command or search destination..."
          value={search}
          onChange={(val) => setSearch(val)}
          onClear={() => setSearch('')}
          autoFocus
          className="w-full"
        />

        <div className="max-h-80 overflow-y-auto space-y-4 pr-1 divide-y divide-slate-100 dark:divide-slate-800">
          {filteredCommands.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              No matching commands or routes found.
            </p>
          ) : (
            categories.map((cat) => (
              <div key={cat} className="space-y-1 pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block px-2">
                  {cat}
                </span>
                <div className="space-y-0.5">
                  {filteredCommands
                    .filter((c) => c.category === cat)
                    .map((item) => (
                      <div
                        key={item.id}
                        onClick={() => handleSelect(item)}
                        className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs transition hover:bg-primary-50 dark:hover:bg-primary-950/40"
                      >
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white block">
                            {item.title}
                          </span>
                          {item.subtitle && (
                            <span className="text-[11px] text-slate-400">
                              {item.subtitle}
                            </span>
                          )}
                        </div>
                        {item.shortcut && (
                          <kbd className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                            {item.shortcut}
                          </kbd>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-400 dark:border-slate-800">
          <span>Navigate with <strong>↑</strong> <strong>↓</strong></span>
          <span>Press <strong>ESC</strong> to close</span>
        </div>
      </div>
    </Dialog>
  );
}
