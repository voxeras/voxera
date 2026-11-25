'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { AutomationBuilder } from '../../../../features/automations/components/automation-builder';
import { Button } from '@voxera/ui';

export default function CreateAutomationPage() {
  const router = useRouter();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push('/automations')}>
          ← Back to Automations
        </Button>
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Create Automation Workflow
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Define triggers, conditions, and automated actions.
          </p>
        </div>
      </div>

      <AutomationBuilder />
    </div>
  );
}
