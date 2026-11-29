'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useTheme } from '../../app/providers';
import { useI18n } from '../../lib/i18n/provider';
import { LOCALES, type LocaleId } from '../../lib/i18n/locales';

function Menu({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    window.addEventListener('mousedown', close);
    return () => window.removeEventListener('mousedown', close);
  }, []);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
        className="flex h-8 max-w-[7.5rem] items-center gap-1 rounded-lg border border-line bg-card px-2 text-xs font-semibold text-ink hover:bg-slate-50 dark:hover:bg-slate-800"
      >
        <span className="truncate">{value}</span>
      </button>
      {open ? (
        <div
          onClick={() => setOpen(false)}
          className="fixed inset-x-3 bottom-3 z-50 max-h-[46vh] overflow-y-auto rounded-xl border border-line bg-card p-1 shadow-card sm:absolute sm:inset-x-auto sm:bottom-auto sm:right-0 sm:top-full sm:mt-2 sm:w-44 sm:max-h-72"
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

function Item({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`flex w-full items-center rounded-lg px-2.5 py-2 text-left text-sm ${active ? 'bg-indigo-50 font-semibold text-indigo-900 dark:bg-indigo-500/15 dark:text-white' : 'text-ink hover:bg-slate-50 dark:hover:bg-slate-800'}`}
    >
      {children}
    </button>
  );
}

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const { t } = useI18n();
  const label = theme === 'dark' ? t('common.dark') : theme === 'light' ? t('common.light') : t('common.system');
  return (
    <Menu label={t('common.appearance')} value={label}>
      {(['light', 'dark', 'system'] as const).map((option) => (
        <Item key={option} active={theme === option} onClick={() => setTheme(option)}>
          {t(`common.${option}`)}
        </Item>
      ))}
    </Menu>
  );
}

export function LanguageMenu() {
  const { locale, setLocale, t } = useI18n();
  const current = LOCALES.find((item) => item.id === locale);
  return (
    <Menu label={t('common.language')} value={current?.label || 'English'}>
      {LOCALES.map((item) => (
        <Item key={item.id} active={locale === item.id} onClick={() => setLocale(item.id as LocaleId)}>
          <T k={item.label} />
        </Item>
      ))}
    </Menu>
  );
}
