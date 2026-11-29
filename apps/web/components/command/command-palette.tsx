'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import { Dialog, SearchInput } from '@voxera/ui';
import { useTenantStore } from '../../lib/tenant/tenant-store';
import { useI18n } from '../../lib/i18n/provider';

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
  const { t } = useI18n();

  // Keyboard shortcut listener: ⌘K or Ctrl+K
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setIsOpen((prev) => !prev);
      }
    };

    const open = () => setIsOpen(true);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('voxera-open-command', open);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('voxera-open-command', open);
    };
  }, []);

  const commands: CommandItem[] = React.useMemo(() => {
    const baseNav: CommandItem[] = [
      { id: 'nav-home', category: 'Navigation', title: t('nav.home'), subtitle: t('cmd.homeSub'), onSelect: () => router.push('/home') },
      { id: 'nav-planner', category: 'Navigation', title: t('nav.planner'), subtitle: t('cmd.plannerSub'), onSelect: () => router.push('/planner') },
      { id: 'nav-calendar', category: 'Navigation', title: t('nav.calendar'), subtitle: t('cmd.calendarSub'), onSelect: () => router.push('/calendar') },
      { id: 'nav-content', category: 'Navigation', title: t('nav.content'), subtitle: t('pages.content'), onSelect: () => router.push('/content') },
      { id: 'nav-youtube', category: 'Navigation', title: t('nav.youtube'), subtitle: t('studios.youtubeTitle'), onSelect: () => router.push('/youtube') },
      { id: 'nav-facebook', category: 'Navigation', title: t('nav.facebook'), subtitle: t('studios.facebookDescription'), onSelect: () => router.push('/facebook') },
      { id: 'nav-instagram', category: 'Navigation', title: t('nav.instagram'), subtitle: t('studios.instagramDescription'), onSelect: () => router.push('/instagram') },
      { id: 'nav-pinterest', category: 'Navigation', title: t('nav.pinterest'), subtitle: t('studios.pinterestDescription'), onSelect: () => router.push('/pinterest') },
      { id: 'nav-linkedin', category: 'Navigation', title: t('nav.linkedin'), subtitle: t('studios.linkedinDescription'), onSelect: () => router.push('/linkedin') },
      { id: 'nav-x', category: 'Navigation', title: t('nav.x'), subtitle: t('studios.xDescription'), onSelect: () => router.push('/x') },
      { id: 'nav-tiktok', category: 'Navigation', title: t('nav.tiktok'), subtitle: t('studios.tiktokDescription'), onSelect: () => router.push('/tiktok') },
      { id: 'nav-threads', category: 'Navigation', title: t('nav.threads'), subtitle: t('studios.threadsDescription'), onSelect: () => router.push('/threads') },
      { id: 'nav-media', category: 'Navigation', title: t('nav.media'), subtitle: t('pages.media'), onSelect: () => router.push('/media') },
      { id: 'nav-inbox', category: 'Navigation', title: t('nav.inbox'), subtitle: t('pages.inbox'), onSelect: () => router.push('/inbox') },
      { id: 'nav-analytics', category: 'Navigation', title: t('nav.analytics'), subtitle: t('nav.analytics'), onSelect: () => router.push('/analytics') },
      { id: 'nav-reports', category: 'Navigation', title: t('nav.reports'), subtitle: t('pages.reports'), onSelect: () => router.push('/reports') },
      { id: 'nav-automations', category: 'Navigation', title: t('nav.automations'), subtitle: t('pages.automations'), onSelect: () => router.push('/automations') },
      { id: 'nav-listening', category: 'Navigation', title: t('nav.listening'), subtitle: t('pages.listening'), onSelect: () => router.push('/listening') },
      { id: 'nav-team', category: 'Navigation', title: t('nav.team'), subtitle: t('pages.team'), onSelect: () => router.push('/team') },
      { id: 'nav-settings', category: 'Navigation', title: t('nav.settings'), subtitle: t('cmd.settingsSub'), onSelect: () => router.push('/settings/profile') },
    ];

    const actions: CommandItem[] = [
      { id: 'act-compose', category: 'Actions', title: t('cmd.newPost'), subtitle: t('cmd.newPostSub'), shortcut: 'C', onSelect: () => router.push('/compose') },
      { id: 'act-search', category: 'Actions', title: t('cmd.search'), subtitle: t('cmd.searchSub'), shortcut: 'S', onSelect: () => router.push('/search') },
    ];

    const workspaceItems: CommandItem[] = availableWorkspaces.map((ws) => ({
      id: `ws-${ws._id}`,
      category: 'Workspaces',
      title: `${t('cmd.switchTo')}: ${ws.name}`,
      subtitle: `Slug: ${ws.slug}`,
      onSelect: () => {
        setActiveWorkspace(ws);
        router.push('/home');
      },
    }));

    return [...actions, ...baseNav, ...workspaceItems];
  }, [router, availableWorkspaces, setActiveWorkspace, t]);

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
      title={t('ui.commandCommandPalette.quickCommandSearch')}
      maxWidth="md"
    >
      <div className="space-y-4 pt-2">
        <SearchInput
          placeholder={t('ui.commandCommandPalette.typeACommandOrSearch')}
          value={search}
          onChange={(val) => setSearch(val)}
          onClear={() => setSearch('')}
          autoFocus
          className="w-full"
        />

        <div className="max-h-80 overflow-y-auto space-y-4 pr-1 divide-y divide-slate-100 dark:divide-slate-800">
          {filteredCommands.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">
              {t('common.noCommands')}
            </p>
          ) : (
            categories.map((cat) => (
              <div key={cat} className="space-y-1 pt-2">
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block px-2">
                  {cat === 'Navigation' ? t('cmd.navigation') : cat === 'Actions' ? t('cmd.actions') : cat === 'Workspaces' ? t('cmd.workspaces') : cat}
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
                            <T k={item.title} />
                          </span>
                          {item.subtitle && (
                            <span className="text-[11px] text-slate-400">
                              <T k={item.subtitle} />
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
          <span><T k="ui.commandCommandPalette.navigateWith" />{' '}<strong>↑</strong> <strong>↓</strong></span>
          <span><T k="ui.commandCommandPalette.press" />{' '}<strong><T k="ui.commandCommandPalette.esc" /></strong>{' '}<T k="ui.commandCommandPalette.toClose" /></span>
        </div>
      </div>
    </Dialog>
  );
}
