'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { usePublicationAttempts } from '../../lib/query/hooks/use-publications';
import { Dialog, Badge, Spinner, Button } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { fmt } from '../../lib/i18n/format';

export interface AttemptHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  publicationId: string;
}

export function AttemptHistoryModal({
  isOpen,
  onClose,
  publicationId,
}: AttemptHistoryModalProps) {
  const { t } = useI18n();
  const { data: attempts = EMPTY_LIST, isLoading } = usePublicationAttempts(publicationId);

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.attemptHistoryModal.publicationExecutionAttempts')}
      description="Inspect durable dispatch attempt logs, idempotency keys, and raw provider responses."
      size="lg"
    >
      <div className="space-y-4 pt-2">
        {isLoading ? (
          <div className="flex h-36 items-center justify-center">
            <Spinner size="md" color="primary" />
          </div>
        ) : attempts.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            <T k="ui.attemptHistoryModal.noDispatchAttemptsRecordedYet" />
          </div>
        ) : (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
            {attempts.map((att: any) => (
              <div key={att._id} className="space-y-2 p-4 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-slate-900 dark:text-white">
                    <T k="ui.attemptHistoryModal.attempt" />{att.attemptNumber}
                  </span>
                  <Badge variant={att.status === 'success' ? 'success' : 'error'} size="sm">
                    {att.status}
                  </Badge>
                </div>

                <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-500">
                  <div><T k="ui.attemptHistoryModal.idempotencyKey" />{' '}<code className="font-mono text-slate-700 dark:text-slate-300">{att.idempotencyKey}</code></div>
                  <div><T k="ui.attemptHistoryModal.started" />{' '}{fmt.time(att.startedAt)}</div>
                  {att.durationMs !== undefined && <div><T k="ui.attemptHistoryModal.duration" />{' '}{att.durationMs}ms</div>}
                  {att.providerPostId && <div><T k="ui.attemptHistoryModal.postId" />{' '}{att.providerPostId}</div>}
                </div>

                {att.error && (
                  <div className="rounded-lg bg-error-50 p-2.5 text-[11px] text-error-700 dark:bg-error-950/40 dark:text-error-400">
                    <span className="font-semibold"><T k="ui.attemptHistoryModal.error" />{att.error.code}): </span>
                    {att.error.message}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}

        <div className="flex justify-end pt-2">
          <Button variant="outline" size="sm" onClick={onClose}>
            <T k="common.close" />
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
