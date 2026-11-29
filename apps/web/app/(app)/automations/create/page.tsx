'use client';

import { T } from '@/components/i18n/t';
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
            <T k="ui.automationsCreate.createAutomationWorkflow" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.automationsCreate.defineTriggersConditionsAndAutomated" />
          </p>
        </div>
      </div>

      <AutomationBuilder />
    </div>
  );
}
