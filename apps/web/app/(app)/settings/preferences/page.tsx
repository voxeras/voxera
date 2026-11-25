'use client';

import * as React from 'react';
import { UserPreferencesForm } from '../../../../components/settings/user-preferences-form';
import { useI18n } from '../../../../lib/i18n/provider';

export default function PreferencesSettingsPage() {
  const { t } = useI18n();
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-ink">
          {t('settings.preferences')}
        </h2>
        <p className="max-w-2xl text-sm text-slate-500 dark:text-slate-400">{t('settings.preferencesHelp')}</p>
      </div>

      <UserPreferencesForm />
    </div>
  );
}
