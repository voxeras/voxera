'use client';

import * as React from 'react';
import { Button } from '@voxera/ui';
import { adsApi, type AdAccountRecord, type AdCampaignRecord } from '../../lib/api/ads';

const ADS_PROVIDER: Record<string, string> = {
  twitter: 'x',
  meta: 'facebook',
};

export function PromotePanel({
  provider,
  sourceId,
  sourceLabel,
}: {
  provider: string;
  sourceId: string;
  sourceLabel?: string;
}) {
  const adsProvider = ADS_PROVIDER[provider] || provider;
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
        const matching = nextAccounts.filter((account) => account.provider === adsProvider);
        setAccounts(matching);
        setAccountId((current) => current || matching[0]?.id || '');
        setCampaigns(nextCampaigns.filter((campaign) => campaign.provider === adsProvider));
      })
      .catch(() => undefined);
  }, [adsProvider, sourceId]);

  React.useEffect(() => {
    if (open) load();
  }, [open, load]);

  if (adsProvider === 'threads') {
    return <p className="text-xs text-slate-500">Threads does not accept an ad from a normal app.</p>;
  }

  return (
    <div className="space-y-2">
      <Button size="sm" variant="outline" type="button" onClick={() => setOpen((current) => !current)}>
        Promote
      </Button>
      {open ? (
        <div className="space-y-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
          <p className="text-xs text-slate-500">
            This uses a saved ads account, not the posting login. A new campaign stays paused until you turn it on.
          </p>
          {!sourceId ? (
            <p className="text-xs text-slate-500">This post has no network id yet, so a campaign cannot be created for it.</p>
          ) : accounts.length === 0 ? (
            <p className="text-xs text-slate-500">Save an ads account on the Ads page before promoting this.</p>
          ) : (
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-xs text-slate-500">
                Ads account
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
                Name
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
                />
              </label>
              <label className="text-xs text-slate-500">
                Daily budget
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
                    const created = await adsApi.createCampaign({
                      adAccountId: accountId,
                      name: name.trim(),
                      dailyBudget: Number(budget),
                      sourceId,
                    });
                    setCampaigns((current) => [created, ...current]);
                    setNote(created.note);
                  } catch (err: any) {
                    setNote(err.message || 'The campaign could not be created.');
                  }
                }}
              >
                Create paused campaign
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
                {campaign.status === 'paused' ? (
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
                    Turn on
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
                    Turn off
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
