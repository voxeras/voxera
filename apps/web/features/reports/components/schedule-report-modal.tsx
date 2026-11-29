'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Dialog, Select, Input, Switch, Button } from '@voxera/ui';
import { useUpdateReportSchedule } from '../hooks/use-reports';
import type { ReportSchedule } from '../types/report.types';
import { notify } from '@/lib/feedback/notify';

export interface ScheduleReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  reportId: string;
  initialSchedule?: ReportSchedule | null;
}

export function ScheduleReportModal({
  isOpen,
  onClose,
  reportId,
  initialSchedule,
}: ScheduleReportModalProps) {
  const { t } = useI18n();
  const updateScheduleMutation = useUpdateReportSchedule();

  const [frequency, setFrequency] = React.useState<'daily' | 'weekly' | 'monthly'>(
    initialSchedule?.frequency || 'weekly'
  );
  const [time, setTime] = React.useState(initialSchedule?.time || '09:00');
  const [recipients, setRecipients] = React.useState(
    initialSchedule?.recipients?.join(', ') || 'team@voxera.com'
  );
  const [format, setFormat] = React.useState<'pdf' | 'csv' | 'json'>(
    initialSchedule?.format || 'pdf'
  );
  const [enabled, setEnabled] = React.useState(initialSchedule?.enabled ?? true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateScheduleMutation.mutateAsync({
        reportId,
        schedule: {
          frequency,
          time,
          recipients: recipients.split(',').map((s) => s.trim()).filter(Boolean),
          format,
          enabled,
        },
      });
      onClose();
    } catch (err: any) {
      notify.error(err.message || 'Failed to update schedule');
    }
  };

  return (
    <Dialog
      isOpen={isOpen}
      onClose={onClose}
      title={t('ui.scheduleReportModal.automatedReportDelivery')}
      description="Configure recurring scheduled report delivery to executive stakeholders."
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-2">
        <div className="flex items-center justify-between rounded-xl bg-slate-50 p-3.5 dark:bg-slate-950/40">
          <div>
            <span className="text-xs font-bold text-slate-900 dark:text-white block">
              <T k="ui.scheduleReportModal.enableScheduledDelivery" />
            </span>
            <span className="text-[11px] text-slate-400">
              <T k="ui.scheduleReportModal.generateAndEmailReportOn" />
            </span>
          </div>
          <Switch checked={enabled} onChange={setEnabled} />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <Select
            label={t('ui.scheduleReportModal.frequency')}
            value={frequency}
            onChange={(e: any) => setFrequency(e.target.value)}
            options={[
              { value: 'daily', label: 'Daily (Every morning)' },
              { value: 'weekly', label: 'Weekly (Every Monday)' },
              { value: 'monthly', label: 'Monthly (1st of month)' },
            ]}
          />

          <Select
            label={t('ui.scheduleReportModal.exportFormat')}
            value={format}
            onChange={(e: any) => setFormat(e.target.value)}
            options={[
              { value: 'pdf', label: 'Executive PDF Dossier' },
              { value: 'csv', label: 'Raw CSV Metrics' },
              { value: 'json', label: 'Structured JSON Payload' },
            ]}
          />
        </div>

        <Input
          label={t('ui.scheduleReportModal.deliveryTimeUtc')}
          type="time"
          value={time}
          onChange={(e) => setTime(e.target.value)}
        />

        <Input
          label={t('ui.scheduleReportModal.recipientEmailAddressesCommaSeparated')}
          placeholder={t('ui.scheduleReportModal.execCompanyComCmoCompany')}
          value={recipients}
          onChange={(e) => setRecipients(e.target.value)}
          required
        />

        <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          <Button variant="outline" size="sm" type="button" onClick={onClose}>
            <T k="feedback.cancel" />
          </Button>
          <Button
            variant="default"
            size="sm"
            type="submit"
            isLoading={updateScheduleMutation.isPending}
          >
            <T k="ui.scheduleReportModal.saveSchedule" />
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
