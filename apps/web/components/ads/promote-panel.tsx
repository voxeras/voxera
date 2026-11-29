'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { Button } from '@voxera/ui';
import { adsApi, type AdAccountRecord, type AdCampaignRecord } from '../../lib/api/ads';
import { useI18n } from '../../lib/i18n/provider';

const SENIORITIES = [3, 4, 5, 6, 7, 8, 10];

const ADS_PROVIDER: Record<string, string> = {
  twitter: 'x',
  meta: 'facebook',
};

export function PromotePanel({
  provider,
  sourceId,
  sourceLabel,
  publicationId,
}: {
  provider: string;
  sourceId: string;
  sourceLabel?: string;
  /** When set (published Facebook, Instagram or LinkedIn Page posts), uses Boost: end date, audience and spend approval. */
  publicationId?: string;
}) {
  const adsProvider = ADS_PROVIDER[provider] || provider;
  const { t } = useI18n();
  const isLinkedIn = adsProvider === 'linkedin';
  const isBoost = Boolean(publicationId) && (adsProvider === 'facebook' || adsProvider === 'instagram' || isLinkedIn);
  const [seniorities, setSeniorities] = React.useState<number[]>([]);
  const [days, setDays] = React.useState('7');
  const [country, setCountry] = React.useState('IN');
  const [ageMin, setAgeMin] = React.useState('');
  const [ageMax, setAgeMax] = React.useState('');
  const [accounts, setAccounts] = React.useState<AdAccountRecord[]>([]);
  const [campaigns, setCampaigns] = React.useState<AdCampaignRecord[]>([]);
  const [accountId, setAccountId] = React.useState('');
  const [name, setName] = React.useState(sourceLabel || 'Promotion');
  const [budget, setBudget] = React.useState('20');
  const [note, setNote] = React.useState<string | null>(null);
  const [open, setOpen] = React.useState(false);

  const load = React.useCallback(() => {
    if (!sourceId) return;
    Promise.all([adsApi.listAccounts(), adsApi.listCampaigns(sourceId)])
      .then(([nextAccounts, nextCampaigns]) => {
        // A Meta ads account can boost both Facebook and Instagram posts.
        const meta = ['facebook', 'instagram'];
        const matching = nextAccounts.filter((account) => account.provider === adsProvider || (isBoost && meta.includes(account.provider)));
        setAccounts(matching);
        setAccountId((current) => current || matching[0]?.id || '');
        setCampaigns(nextCampaigns.filter((campaign) => campaign.provider === adsProvider));
      })
      .catch(() => undefined);
  }, [adsProvider, sourceId, isBoost]);

  React.useEffect(() => {
    if (open) load();
  }, [open, load]);

  if (adsProvider === 'threads') {
    return <p className="text-xs text-slate-500"><T k="ui.adsPromotePanel.threadsDoesNotAcceptAn" /></p>;
  }

  return (
    <div className="space-y-2">
      <Button size="sm" variant="outline" type="button" onClick={() => setOpen((current) => !current)}>
        {isBoost ? 'Boost' : 'Promote'}
      </Button>
      {open ? (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <p className="text-xs text-slate-500">
            <T k="ui.adsPromotePanel.thisUsesASavedAds" />
          </p>
          {!sourceId ? (
            <p className="text-xs text-slate-500"><T k="ui.adsPromotePanel.thisPostHasNoNetwork" /></p>
          ) : accounts.length === 0 ? (
            <p className="text-xs text-slate-500"><T k="ui.adsPromotePanel.saveAnAdsAccountOn" /></p>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs text-slate-500">
                <T k="adsPage.account" />
                <select
                  value={accountId}
                  onChange={(event) => setAccountId(event.target.value)}
                  className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
                >
                  {accounts.map((account) => (
                    <option key={account.id} value={account.id}>
                      {account.externalAccountId}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-500">
                <T k="adsPage.name" />
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
                />
              </label>
              {isBoost ? (
                <>
                  <label className="text-xs text-slate-500">
                    <T k="ui.adsPromotePanel.days" />
                    <input type="number" min="1" max="90" value={days} onChange={(e) => setDays(e.target.value)} className="mt-1 block w-16 rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700" />
                  </label>
                  <label className="text-xs text-slate-500">
                    <T k="adsPage.country" />
                    <input maxLength={2} value={country} onChange={(e) => setCountry(e.target.value.toUpperCase())} className="mt-1 block w-14 rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700" />
                  </label>
                  {isLinkedIn ? (
                    <fieldset className="text-xs text-slate-500">
                      <legend>{t('ads.seniority')}</legend>
                      <span className="mt-1 flex flex-wrap gap-2">
                        {SENIORITIES.map((n) => (
                          <label key={n} className="flex items-center gap-1 text-slate-700 dark:text-slate-200">
                            <input type="checkbox" checked={seniorities.includes(n)} onChange={(e) => setSeniorities((cur) => (e.target.checked ? [...cur, n] : cur.filter((x) => x !== n)))} />
                            {t(`ads.seniority.${n}`)}
                          </label>
                        ))}
                      </span>
                    </fieldset>
                  ) : (
                  <label className="text-xs text-slate-500">
                      <T k="ui.adsPromotePanel.ages" />
                      <span className="mt-1 flex items-center gap-1">
                        <input type="number" min="18" max="65" placeholder="18" value={ageMin} onChange={(e) => setAgeMin(e.target.value)} className="block w-14 rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700" />
                        –
                        <input type="number" min="18" max="65" placeholder="65" value={ageMax} onChange={(e) => setAgeMax(e.target.value)} className="block w-14 rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700" />
                      </span>
                    </label>
                  )}
                </>
              ) : null}
              <label className="text-xs text-slate-500">
                <T k="adsPage.dailyBudget" />
                <input
                  type="number"
                  min="1"
                  value={budget}
                  onChange={(event) => setBudget(event.target.value)}
                  className="mt-1 block w-24 rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
                />
              </label>
              <Button
                size="sm"
                type="button"
                disabled={!sourceId}
                onClick={async () => {
                  setNote(null);
                  try {
                    const created = isBoost
                      ? await adsApi.boost({
                          publicationId: publicationId!,
                          adAccountId: accountId,
                          dailyBudget: Number(budget),
                          days: Number(days),
                          country,
                          ...(ageMin && !isLinkedIn ? { ageMin: Number(ageMin) } : {}),
                          ...(ageMax && !isLinkedIn ? { ageMax: Number(ageMax) } : {}),
                          ...(isLinkedIn && seniorities.length ? { seniorities } : {}),
                        })
                      : await adsApi.createCampaign({
                          adAccountId: accountId,
                          name: name.trim(),
                          dailyBudget: Number(budget),
                          sourceId,
                        });
                    setCampaigns((current) => [created, ...current]);
                    setNote(created.needsApproval ? `Total ${created.totalBudget} is above this account’s spend limit, so it needs approval on the Ads page before it can run.` : created.note);
                  } catch (err: any) {
                    setNote(err.message || 'The campaign could not be created.');
                  }
                }}
              >
                {isBoost ? `Create boost (${(Number(budget) || 0) * (Number(days) || 0)} total)` : 'Create paused campaign'}
              </Button>
            </div>
          )}
          <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
            {campaigns.map((campaign) => (
              <li key={campaign.id} className="flex flex-wrap items-center justify-between gap-2">
                <span>
                  {campaign.name} · {campaign.dailyBudget}/day · {campaign.status}
                  {campaign.note ? ` · ${campaign.note}` : ''}
                </span>
                {campaign.needsApproval ? (
                  <span className="rounded-full bg-amber-50 px-2 py-0.5 font-semibold text-amber-800"><T k="ui.adsPromotePanel.needsApproval" /></span>
                ) : campaign.status === 'paused' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={async () => {
                      try {
                        const updated = await adsApi.enableCampaign(campaign.id);
                        setCampaigns((current) => current.map((item) => (item.id === updated.id ? updated : item)));
                        setNote(updated.note);
                      } catch (err: any) {
                        setNote(err.message || 'The campaign stayed paused.');
                      }
                    }}
                  >
                    <T k="ui.adsPromotePanel.turnOn" />
                  </Button>
                ) : campaign.status === 'on' ? (
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={async () => {
                      try {
                        const updated = await adsApi.pauseCampaign(campaign.id);
                        setCampaigns((current) => current.map((item) => (item.id === updated.id ? updated : item)));
                        setNote(updated.note);
                      } catch (err: any) {
                        setNote(err.message || 'The campaign stayed on.');
                      }
                    }}
                  >
                    <T k="ui.adsPromotePanel.turnOff" />
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
          {note ? <p className="text-xs text-slate-500">{note}</p> : null}
        </div>
      ) : null}
    </div>
  );
}
