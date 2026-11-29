'use client';

import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { adsApi } from '../../lib/api/ads';
import { T } from '../../components/i18n/t';
import { useI18n } from '../../lib/i18n/provider';
import { fmt } from '../../lib/i18n/format';

const nf = new Intl.NumberFormat(undefined, { maximumFractionDigits: 0 });
const money = new Intl.NumberFormat(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">{label}</p>
      <p className="mt-1 text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{value}</p>
      {hint ? <p className="text-[11px] text-slate-500">{hint}</p> : null}
    </div>
  );
}

/**
 * Spend and results across boosts and campaigns, from numbers the worker refreshes every 6 hours.
 * Spend is in each ad account's own currency, so totals mix currencies when accounts differ.
 */
export function AdsResults({ refreshKey }: { refreshKey?: number }) {
  const { t } = useI18n();
  const { data, isLoading, isError } = useQuery({ queryKey: ['ads-summary', refreshKey], queryFn: () => adsApi.summary(), staleTime: 60_000 });
  if (isLoading) return <p className="text-sm text-slate-500"><T k="ads.resultsLoading" /></p>;
  if (isError || !data) return null;
  const withResults = data.campaigns.filter((c) => c.results);
  if (!data.campaigns.length) return null;
  const totals = data.totals;
  return (
    <section className="space-y-3" aria-labelledby="ads-results-title">
      <div className="flex items-baseline justify-between gap-2">
        <h2 id="ads-results-title" className="text-sm font-bold">
          <T k="ads.resultsTitle" />
        </h2>
        <p className="text-[11px] text-slate-500">
          {data.lastSyncedAt ? `Updated ${fmt.dateTime(data.lastSyncedAt)}` : 'Not synced yet. Numbers refresh every 6 hours.'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <Tile label={t('ads.spend')} value={money.format(totals.spend)} hint={t('ads.inAccountCurrency')} />
        <Tile label={t('ads.impressions')} value={nf.format(totals.impressions)} />
        <Tile label={t('ads.clicks')} value={nf.format(totals.clicks)} />
        <Tile label={t('ads.ctr')} value={`${totals.ctr.toFixed(2)}%`} />
        <Tile label={t('ads.costPerClick')} value={totals.cpc == null ? '—' : money.format(totals.cpc)} />
      </div>

      {data.accounts.some((a) => a.approvalThreshold > 0) || data.pendingApprovals ? (
        <div className="rounded-xl border border-slate-200 p-3 text-xs dark:border-slate-800">
          <p className="font-semibold"><T k="ads.spendApproval" /></p>
          {data.pendingApprovals ? <p className="mt-1 text-amber-700">{data.pendingApprovals} boost{data.pendingApprovals === 1 ? '' : 's'} waiting for approval.</p> : null}
          <ul className="mt-1 space-y-1">
            {data.accounts
              .filter((a) => a.approvalThreshold > 0)
              .map((a) => (
                <li key={a.id} className="text-slate-600 dark:text-slate-300">
                  {a.provider} {a.externalAccountId}: {money.format(a.spend)} spent · boosts over {money.format(a.approvalThreshold)} need a second person
                </li>
              ))}
          </ul>
        </div>
      ) : null}

      {withResults.length ? (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-[11px] uppercase tracking-wide text-slate-500 dark:bg-slate-900">
              <tr>
                <th className="px-3 py-2"><T k="ads.campaign" /></th>
                <th className="px-3 py-2"><T k="ads.network" /></th>
                <th className="px-3 py-2 text-right"><T k="ads.spend" /></th>
                <th className="px-3 py-2 text-right"><T k="ads.impressions" /></th>
                <th className="px-3 py-2 text-right"><T k="ads.clicks" /></th>
                <th className="px-3 py-2 text-right"><T k="ads.ctr" /></th>
                <th className="px-3 py-2 text-right"><T k="ads.cpc" /></th>
              </tr>
            </thead>
            <tbody>
              {withResults.map((c) => (
                <tr key={c.id} className="border-t border-slate-100 dark:border-slate-800">
                  <td className="px-3 py-2">
                    {c.name}
                    {c.results?.error ? <span className="block text-[11px] text-amber-700"><T k="ui.adsAdsResults.lastRefreshFailed" />{' '}{c.results.error}</span> : null}
                  </td>
                  <td className="px-3 py-2">{c.provider}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{money.format(c.results!.spend)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{nf.format(c.results!.impressions)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{nf.format(c.results!.clicks)}</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.results!.ctr.toFixed(2)}%</td>
                  <td className="px-3 py-2 text-right tabular-nums">{c.results!.cpc == null ? '—' : money.format(c.results!.cpc)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="text-xs text-slate-500"><T k="ads.resultsEmpty" /></p>
      )}
    </section>
  );
}
