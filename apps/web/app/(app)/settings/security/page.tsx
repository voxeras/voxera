'use client';

import * as React from 'react';
import { SessionList } from '../../../../components/security/session-list';

export default function SecuritySettingsPage() {
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">
          Security & Active Devices
        </h2>
        <p className="text-xs text-slate-500">
          Review all currently authenticated devices, browser sessions, and revoke unrecognized access.
        </p>
      </div>

      <SessionList />
    </div>
  );
}
