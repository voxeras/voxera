'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Dialog, Input, Button } from '@voxera/ui';

export interface DangerZoneProps {
  title: string;
  description: string;
  actionLabel: string;
  confirmTextRequired?: string;
  onConfirm: () => Promise<void> | void;
  isLoading?: boolean;
}

export function DangerZone({
  title,
  description,
  actionLabel,
  confirmTextRequired,
  onConfirm,
  isLoading = false,
}: DangerZoneProps) {
  const [isOpen, setIsOpen] = React.useState(false);
  const [typedConfirm, setTypedConfirm] = React.useState('');

  const isConfirmed = !confirmTextRequired || typedConfirm.trim() === confirmTextRequired.trim();

  const handleExecute = async () => {
    if (!isConfirmed) return;
    await onConfirm();
    setIsOpen(false);
  };

  return (
    <div className="rounded-2xl border border-rose-200 bg-rose-50/40 p-6 dark:border-rose-900/40 dark:bg-rose-950/20">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-rose-800 dark:text-rose-300">
            {title}
          </h3>
          <p className="text-xs text-rose-600/80 dark:text-rose-400 max-w-xl">
            {description}
          </p>
        </div>

        <Button
          variant="danger"
          size="sm"
          onClick={() => setIsOpen(true)}
          className="shrink-0"
        >
          {actionLabel}
        </Button>
      </div>

      {isOpen && (
        <Dialog
          isOpen={isOpen}
          onClose={() => setIsOpen(false)}
          title={`Confirm Action: ${title}`}
          description={description}
          maxWidth="md"
        >
          <div className="space-y-4 pt-2">
            {confirmTextRequired && (
              <div className="space-y-2">
                <p className="text-xs text-slate-600 dark:text-slate-400">
                  <T k="ui.settingsDangerZone.pleaseType" />{' '}<strong className="font-mono text-slate-900 dark:text-white">{confirmTextRequired}</strong>{' '}<T k="ui.settingsDangerZone.toConfirm" />
                </p>
                <Input
                  value={typedConfirm}
                  onChange={(e) => setTypedConfirm(e.target.value)}
                  placeholder={confirmTextRequired}
                />
              </div>
            )}

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <Button variant="outline" size="sm" onClick={() => setIsOpen(false)}>
                <T k="feedback.cancel" />
              </Button>
              <Button
                variant="danger"
                size="sm"
                disabled={!isConfirmed}
                isLoading={isLoading}
                onClick={handleExecute}
              >
                {actionLabel}
              </Button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
}
