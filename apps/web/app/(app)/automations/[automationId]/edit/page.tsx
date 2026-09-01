'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAutomation } from '../../../../../features/automations/hooks/use-automations';
import { AutomationBuilder } from '../../../../../features/automations/components/automation-builder';
import { Spinner, Button } from '@voxera/ui';

export default function EditAutomationPage() {
  const params = useParams();
  const router = useRouter();
  const automationId = params.automationId as string;

  const { data: rule, isLoading } = useAutomation(automationId);

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (!rule) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Rule Not Found</h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/app/automations')}>
          Return to Automations
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="sm" onClick={() => router.push(`/app/automations/${automationId}`)}>
          ← Back to Rule
        </Button>
        <div>
          <h1 className="text-xl font-black tracking-tight text-slate-900 dark:text-white sm:text-2xl">
            Editing Automation: {rule.name}
          </h1>
          <p className="text-xs text-slate-500">
            Modify trigger events, filter logic, or target actions.
          </p>
        </div>
      </div>

      <AutomationBuilder initialRule={rule} />
    </div>
  );
}
