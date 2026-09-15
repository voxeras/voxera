'use client';

import * as React from 'react';
import { UserPreferencesForm } from '../../../../components/settings/user-preferences-form';

export default function PreferencesSettingsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
          Application Preferences
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          Customize your visual appearance, interface density, and default landing views.
        </p>
      </div>

      <UserPreferencesForm />
    </div>
  );
}
