'use client';

import * as React from 'react';
import { notify } from '../../../lib/feedback/notify';
import { Button } from '@voxera/ui';
import { adsApi, type AdAccountRecord, type AdCampaignRecord } from '../../../lib/api/ads';

const PROVIDERS = ['youtube', 'facebook', 'instagram', 'tiktok', 'linkedin', 'x', 'pinterest'];

export default function AdsPage() {
  const [accounts, setAccounts] = React.useState<AdAccountRecord[]>([]);
  const [provider, setProvider] = React.useState('youtube');
  const [externalAccountId, setExternalAccountId] = React.useState('');
  const [accessToken, setAccessToken] = React.useState('');
  const [note, setNote] = React.useState<string | null>(null);
  const [campaigns, setCampaigns] = React.useState<AdCampaignRecord[]>([]);
  const [adAccountId, setAdAccountId] = React.useState('');
  const [campaignName, setCampaignName] = React.useState('');
  const [budget, setBudget] = React.useState('10');
  const [sourceId, setSourceId] = React.useState('');
  const [sourceIdB, setSourceIdB] = React.useState('');
  const [objective, setObjective] = React.useState('');
  const [country, setCountry] = React.useState('US');
  const [audienceId, setAudienceId] = React.useState('');
  const [pixelId, setPixelId] = React.useState('');
  const [insights, setInsights] = React.useState<Record<string, { insights: Record<string, number> | null; note: string | null }>>({});

  const load = React.useCallback(() => {
    adsApi.listAccounts().then(setAccounts).catch(() => setAccounts([]));
    adsApi.listCampaigns().then(setCampaigns).catch(() => setCampaigns([]));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">Ads</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          An ads account is separate from the account that publishes posts. The token is saved encrypted and is not shown again.
          Threads cannot be saved here.
        </p>
      </div>
      <form
        className="flex flex-wrap items-end gap-2 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (event) => {
          event.preventDefault();
          setNote(null);
          try {
            await adsApi.saveAccount({
              provider,
              externalAccountId: externalAccountId.trim(),
              accessToken: accessToken.trim(),
            });
            setExternalAccountId('');
            setAccessToken('');
            setNote('Ads account saved.');
            load();
          } catch (err: any) {
            setNote(err.message || 'The ads account could not be saved.');
          }
        }}
      >
        <label className="text-xs text-slate-500">
          Network
          <select
            value={provider}
            onChange={(event) => setProvider(event.target.value)}
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          >
            {PROVIDERS.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-slate-500">
          Ads account id
          <input
            value={externalAccountId}
            onChange={(event) => setExternalAccountId(event.target.value)}
            required
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          />
        </label>
        <label className="text-xs text-slate-500">
          Access token
          <input
            type="password"
            value={accessToken}
            onChange={(event) => setAccessToken(event.target.value)}
            required
            className="mt-1 block rounded-lg border border-slate-200 bg-transparent px-2 py-1.5 text-sm dark:border-slate-700"
          />
        </label>
        <Button size="sm" type="submit">
          Save ads account
        </Button>
        {note ? <p className="text-xs text-slate-500">{note}</p> : null}
      </form>
      <ul className="space-y-2">
        {accounts.length === 0 ? <li className="text-sm text-slate-500">No ads accounts yet.</li> : null}
        {accounts.map((account) => (
          <li
            key={account.id}
            className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800"
          >
            <span className="flex flex-wrap items-center gap-2">
              {account.provider} · {account.externalAccountId}
              <label className="flex items-center gap-1 text-xs text-slate-500">
                Approval above
                <input
                  type="number"
                  min={0}
                  defaultValue={account.approvalThreshold || 0}
                  aria-label="Spend that needs approval"
                  className="w-24 rounded-lg border border-slate-200 bg-transparent px-2 py-1 dark:border-slate-700"
                  onBlur={(e) =>
                    adsApi
                      .setApprovalThreshold(account.id, Number(e.target.value) || 0)
                      .then(() => notify.success('Spend limit saved. 0 means boosts never need approval.'))
                      .catch((err: Error) => notify.error(err.message))
                  }
                />
              </label>
            </span>
            <Button
              size="sm"
              variant="outline"
              type="button"
              onClick={() => adsApi.removeAccount(account.id).then(load).catch((err) => setNote(err.message))}
            >
              Remove
            </Button>
          </li>
        ))}
      </ul>

      <form
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!adAccountId) return;
          setNote(null);
          try {
            const sources = [sourceId.trim(), sourceIdB.trim()].filter(Boolean);
            if (sources.length === 0) throw new Error('Paste a video or post id.');
            for (const [index, id] of sources.entries()) {
              await adsApi.createCampaign({
                adAccountId,
                name: sources.length > 1 ? `${campaignName.trim()} ${index === 0 ? 'A' : 'B'}` : campaignName.trim(),
                dailyBudget: Number(budget),
                sourceId: id,
                objective: objective.trim() || undefined,
                country: country.trim() || undefined,
                audienceId: audienceId.trim() || undefined,
                pixelId: pixelId.trim() || undefined,
              });
            }
            setSourceId('');
            setSourceIdB('');
            setNote(sources.length > 1 ? 'Two paused campaigns were created for A/B.' : 'Paused campaign created.');
            load();
          } catch (err: any) {
            setNote(err.message || 'The campaign was not created.');
          }
        }}
      >
        <h2 className="text-sm font-bold">Create a paused campaign</h2>
        <p className="text-xs text-slate-500">
          Lookalikes are not built here. Paste a network audience id or pixel id if the network already has one. Two source ids create two rows.
        </p>
        <div className="flex flex-wrap gap-2">
          <select
            value={adAccountId}
            onChange={(event) => setAdAccountId(event.target.value)}
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
            required
          >
            <option value="">Ads account</option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.provider} · {account.externalAccountId}
              </option>
            ))}
          </select>
          <input
            value={campaignName}
            onChange={(event) => setCampaignName(event.target.value)}
            placeholder="Name"
            required
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <input
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
            placeholder="Daily budget"
            required
            className="w-28 rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <input
            value={objective}
            onChange={(event) => setObjective(event.target.value)}
            placeholder="Objective"
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <input
            value={country}
            onChange={(event) => setCountry(event.target.value)}
            placeholder="Country"
            className="w-20 rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <input
            value={sourceId}
            onChange={(event) => setSourceId(event.target.value)}
            placeholder="Post / video id A"
            required
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <input
            value={sourceIdB}
            onChange={(event) => setSourceIdB(event.target.value)}
            placeholder="Optional B id"
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <input
            value={audienceId}
            onChange={(event) => setAudienceId(event.target.value)}
            placeholder="Pasted audience id"
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <input
            value={pixelId}
            onChange={(event) => setPixelId(event.target.value)}
            placeholder="Pasted pixel id"
            className="rounded-lg border border-slate-200 px-2 py-1.5 text-sm dark:border-slate-700"
          />
          <Button size="sm" type="submit">
            Create paused
          </Button>
        </div>
      </form>

      <ul className="space-y-2">
        {campaigns.length === 0 ? <li className="text-sm text-slate-500">No campaigns yet.</li> : null}
        {campaigns.map((campaign) => (
          <li key={campaign.id} className="rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-800">
            <div className="flex items-center justify-between gap-2">
              <span>
                {campaign.name} · {campaign.provider} · {campaign.needsApproval ? 'needs approval' : campaign.status}
                {campaign.country ? ` · ${campaign.country}` : ''}
                {campaign.totalBudget ? ` · ${campaign.totalBudget} total` : ''}
                {campaign.endsAt ? ` · ends ${new Date(campaign.endsAt).toLocaleDateString()}` : ''}
              </span>
              <div className="flex gap-2">
                {campaign.needsApproval ? (
                  <Button
                    size="sm"
                    type="button"
                    onClick={() =>
                      adsApi
                        .approveCampaign(campaign.id)
                        .then(() => (notify.success('Boost approved. It can be switched on now.'), load()))
                        .catch((err: Error) => notify.error(err.message))
                    }
                  >
                    Approve spend
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="outline"
                    type="button"
                    onClick={() => adsApi.enableCampaign(campaign.id).then(load).catch((err: Error) => notify.error(err.message))}
                  >
                    Enable
                  </Button>
                )}
                <Button size="sm" variant="outline" type="button" onClick={() => adsApi.pauseCampaign(campaign.id).then(load)}>
                  Pause
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  type="button"
                  onClick={() =>
                    adsApi
                      .getInsights(campaign.id)
                      .then((result) => setInsights((current) => ({ ...current, [campaign.id]: result })))
                  }
                >
                  Insights
                </Button>
              </div>
            </div>
            {campaign.note ? <p className="mt-1 text-xs text-slate-500">{campaign.note}</p> : null}
            {insights[campaign.id]?.insights ? (
              <p className="mt-1 text-xs text-slate-500">
                {Object.entries(insights[campaign.id].insights || {})
                  .map(([key, value]) => `${key} ${value}`)
                  .join(' · ')}
              </p>
            ) : insights[campaign.id]?.note ? (
              <p className="mt-1 text-xs text-amber-700">{insights[campaign.id].note}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
