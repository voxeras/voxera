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
        <Button variant="ghost" size="sm" onClick={() => router.push('/app/automations')}>
          ← Back to Automations
        </Button>
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Create Automation Workflow
          </h1>
          <p className="text-xs text-slate-500">
            Define triggers, conditions, and automated actions.
          </p>
        </div>
      </div>

      <AutomationBuilder />
    </div>
  );
}
