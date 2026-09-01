'use client';

import * as React from 'react';
import { Select, Button } from '@voxera/ui';

export function UserPreferencesForm() {
  const [theme, setTheme] = React.useState('system');
  const [defaultLanding, setDefaultLanding] = React.useState('/app/home');
  const [calendarView, setCalendarView] = React.useState('month');
  const [density, setDensity] = React.useState('comfortable');
  const [saved, setSaved] = React.useState(false);

  React.useEffect(() => {
    try {
      const storedTheme = localStorage.getItem('voxera_theme');
      const storedLanding = localStorage.getItem('voxera_landing');
      const storedCal = localStorage.getItem('voxera_cal_view');
      const storedDensity = localStorage.getItem('voxera_density');

      if (storedTheme) setTheme(storedTheme);
      if (storedLanding) setDefaultLanding(storedLanding);
      if (storedCal) setCalendarView(storedCal);
      if (storedDensity) setDensity(storedDensity);
    } catch (_err) {
      // LocalStorage may be unavailable
    }
  }, []);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem('voxera_theme', theme);
      localStorage.setItem('voxera_landing', defaultLanding);
      localStorage.setItem('voxera_cal_view', calendarView);
      localStorage.setItem('voxera_density', density);

      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else if (theme === 'light') {
        document.documentElement.classList.remove('dark');
      } else {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        if (prefersDark) {
          document.documentElement.classList.add('dark');
        } else {
          document.documentElement.classList.remove('dark');
        }
      }

      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    } catch (_err) {
      // LocalStorage may be unavailable
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {saved && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
          ✓ Preferences saved successfully to this browser.
        </div>
      )}

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Appearance & Themes
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Visual Theme"
            value={theme}
            onChange={(e: any) => setTheme(e.target.value)}
            options={[
              { value: 'system', label: 'System Default' },
              { value: 'light', label: 'Light Mode' },
              { value: 'dark', label: 'Dark Mode' },
            ]}
          />

          <Select
            label="Interface Density"
            value={density}
            onChange={(e: any) => setDensity(e.target.value)}
            options={[
              { value: 'comfortable', label: 'Comfortable (Standard)' },
              { value: 'compact', label: 'Compact (Dense)' },
            ]}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900 space-y-4">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Navigation & Defaults
        </h3>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Select
            label="Default Landing View"
            value={defaultLanding}
            onChange={(e: any) => setDefaultLanding(e.target.value)}
            options={[
              { value: '/app/home', label: 'Dashboard Overview' },
              { value: '/app/planner', label: 'Content Planner' },
              { value: '/app/calendar', label: 'Publishing Calendar' },
              { value: '/app/compose', label: 'Universal Composer' },
            ]}
          />

          <Select
            label="Default Calendar View"
            value={calendarView}
            onChange={(e: any) => setCalendarView(e.target.value)}
            options={[
              { value: 'month', label: 'Month Grid View' },
              { value: 'week', label: 'Weekly Columns' },
              { value: 'agenda', label: 'List / Agenda View' },
            ]}
          />
        </div>
      </div>

      <div className="flex justify-end">
        <Button variant="default" size="sm" type="submit">
          Save Preferences
        </Button>
      </div>
    </form>
  );
}
