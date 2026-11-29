'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import Link from 'next/link';
import { useInvoices } from '../../../../../lib/query/hooks/use-billing';
import { planUpgradeMessage } from '../../../../../lib/billing/plan-error';
import { Button, Badge, Spinner, EmptyState } from '@voxera/ui';
import { EMPTY_LIST } from '@/lib/query/empty';
import { fmt } from '../../../../../lib/i18n/format';

export default function BillingInvoicesPage() {
  const { t } = useI18n();
  const { data: invoices = EMPTY_LIST, isLoading, isError, error } = useInvoices();

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/settings/billing">
          <Button variant="ghost" size="sm">
            ← Billing
          </Button>
        </Link>
        <div>
          <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="ui.settingsBillingInvoices.invoicesReceipts" />
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.settingsBillingInvoices.downloadPastReceiptsAndView" />
          </p>
        </div>
      </div>

      {isError ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/40 dark:text-amber-200">
          {planUpgradeMessage(error, 'Could not load invoices for this organization.')}
        </div>
      ) : isLoading ? (
        <div className="flex h-48 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="md" color="primary" />
        </div>
      ) : invoices.length === 0 ? (
        <EmptyState
          title={t('ui.settingsBillingInvoices.noInvoicesFound')}
          description="No gateway invoices were returned for this organization."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
            <thead className="border-b border-slate-100 bg-slate-50/80 font-bold uppercase tracking-wider text-slate-400 dark:border-slate-800 dark:bg-slate-950/40">
              <tr>
                <th className="px-4 py-3"><T k="ui.settingsBillingInvoices.invoiceNumber" /></th>
                <th className="px-4 py-3"><T k="ui.settingsBillingInvoices.date" /></th>
                <th className="px-4 py-3"><T k="ui.settingsBillingInvoices.amount" /></th>
                <th className="px-4 py-3"><T k="int.status" /></th>
                <th className="px-4 py-3 text-right"><T k="ui.settingsBillingInvoices.receipt" /></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-mono">
              {invoices.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-4 py-3 text-slate-400">
                    {fmt.date(inv.issuedAt)}
                  </td>
                  <td className="px-4 py-3 font-bold text-slate-900 dark:text-white">
                    ${inv.amount.toFixed(2)} {inv.currency}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant="success" size="sm" className="capitalize text-[10px]">
                      {inv.status}
                    </Badge>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <Button variant="outline" size="sm" className="text-xs">
                      <T k="ui.settingsBillingInvoices.downloadPdf" />
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
