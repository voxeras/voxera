'use client';

import * as React from 'react';
import { UserPreferencesForm } from '../../../../components/settings/user-preferences-form';

export default function PreferencesSettingsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Application Preferences
        </h2>
        <p className="text-xs text-slate-500">
          Customize your visual appearance, interface density, and default landing views.
        </p>
      </div>

      <UserPreferencesForm />
    </div>
  );
}
