'use client';

import * as React from 'react';
import { Select, Button } from '@voxera/ui';
import { useTheme } from '../../app/providers';
import { useI18n } from '../../lib/i18n/provider';
import { LOCALES, type LocaleId } from '../../lib/i18n/locales';

export function UserPreferencesForm() {
  const { theme, setTheme, density, setDensity } = useTheme();
  const { locale, setLocale, t } = useI18n();
  const [defaultLanding, setDefaultLanding] = React.useState('/home');
  const [calendarView, setCalendarView] = React.useState('month');
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    const landing = localStorage.getItem('voxera_landing');
    const calendar = localStorage.getItem('voxera_cal_view');
    if (landing) setDefaultLanding(landing);
    if (calendar) setCalendarView(calendar);
  }, []);

  const handleSave = (event: React.FormEvent) => {
    event.preventDefault();
    localStorage.setItem('voxera_landing', defaultLanding);
    localStorage.setItem('voxera_cal_view', calendarView);
    localStorage.setItem('voxera-theme', theme);
    localStorage.setItem('voxera-density', density);
    localStorage.setItem('voxera-locale', locale);
    setSaved(true);
    window.setTimeout(() => setSaved(false), 2500);
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {saved ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          {t('settings.saved')}
        </div>
      ) : null}

      <div className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-xs sm:p-6">
        <h3 className="text-sm font-semibold text-ink">{t('settings.appearanceTitle')}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label={t('settings.theme')}
            value={theme}
            onChange={(event) => setTheme(event.target.value as 'light' | 'dark' | 'system')}
            options={[
              { value: 'system', label: t('common.system') },
              { value: 'light', label: t('common.light') },
              { value: 'dark', label: t('common.dark') },
            ]}
          />
          <Select
            label={t('settings.density')}
            value={density}
            onChange={(event) => setDensity(event.target.value as 'comfortable' | 'compact')}
            options={[
              { value: 'comfortable', label: t('settings.comfortable') },
              { value: 'compact', label: t('settings.compact') },
            ]}
          />
          <Select
            label={t('settings.language')}
            value={locale}
            onChange={(event) => setLocale(event.target.value as LocaleId)}
            options={LOCALES.map((item) => ({ value: item.id, label: item.label }))}
          />
        </div>
      </div>

      <div className="space-y-4 rounded-2xl border border-line bg-card p-4 shadow-xs sm:p-6">
        <h3 className="text-sm font-semibold text-ink">{t('settings.navigation')}</h3>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label={t('settings.landing')}
            value={defaultLanding}
            onChange={(event) => setDefaultLanding(event.target.value)}
            options={[
              { value: '/home', label: t('nav.home') },
              { value: '/planner', label: t('nav.planner') },
              { value: '/calendar', label: t('nav.calendar') },
              { value: '/compose', label: t('nav.compose') },
            ]}
          />
          <Select
            label={t('settings.calendarView')}
            value={calendarView}
            onChange={(event) => setCalendarView(event.target.value)}
            options={[
              { value: 'month', label: t('settings.month') },
              { value: 'week', label: t('settings.week') },
              { value: 'agenda', label: t('settings.agenda') },
            ]}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button variant="default" size="sm" type="submit">
          {t('settings.save')}
        </Button>
      </div>
    </form>
  );
}
