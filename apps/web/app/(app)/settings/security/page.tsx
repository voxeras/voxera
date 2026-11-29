'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { SessionList } from '../../../../components/security/session-list';

export default function SecuritySettingsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
          <T k="ui.settingsSecurity.securityActiveDevices" />
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
          <T k="ui.settingsSecurity.reviewAllCurrentlyAuthenticatedDevices" />
        </p>
      </div>

      <SessionList />
    </div>
  );
}
