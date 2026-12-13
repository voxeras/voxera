'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Button, Input, EmptyState, Spinner } from '@voxera/ui';
import { advocacyApi, type AdvocacyAccount, type AdvocacyLeader, type AdvocacyPack } from '../../../lib/api/advocacy';
import { socialApi } from '../../../lib/api/social';

export default function AdvocacyPage() {
  const { t } = useI18n();
  const [packs, setPacks] = React.useState<AdvocacyPack[]>([]);
  const [accounts, setAccounts] = React.useState<AdvocacyAccount[]>([]);
  const [mine, setMine] = React.useState<Array<{ id: string; provider: string; username: string }>>([]);
  const [leaders, setLeaders] = React.useState<AdvocacyLeader[]>([]);
  const [title, setTitle] = React.useState('');
  const [text, setText] = React.useState('');
  const [packId, setPackId] = React.useState('');
  const [accountId, setAccountId] = React.useState('');
  const [bindId, setBindId] = React.useState('');
  const [note, setNote] = React.useState<string | null>(null);
  const [loading, setLoading] = React.useState(true);

  const load = React.useCallback(() => {
    setLoading(true);
    Promise.all([
      advocacyApi.listPacks().catch(() => []),
      advocacyApi.listAccounts().catch(() => []),
      advocacyApi.leaderboard().catch(() => []),
      socialApi.listAccounts().catch(() => []),
    ])
      .then(([nextPacks, nextAccounts, nextLeaders, social]) => {
        setPacks(nextPacks);
        setAccounts(nextAccounts);
        setLeaders(nextLeaders);
        setMine(
          (social as Array<{ id?: string; _id?: string; provider: string; username: string }>).map((account) => ({
            id: account.id || account._id || '',
            provider: account.provider,
            username: account.username,
          }))
        );
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <Spinner size="md" color="primary" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="nav.advocacy" /></h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          <T k="ui.advocacy.approvedPacksOnlySharesCount" />
        </p>
      </div>
      {note ? <p className="text-sm text-slate-500">{note}</p> : null}

      <form
        className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
        onSubmit={async (event) => {
          event.preventDefault();
          setNote(null);
          try {
            await advocacyApi.createPack({ title: title.trim(), text: text.trim() });
            setTitle('');
            setText('');
            load();
          } catch (err: any) {
            setNote(err.message || 'The pack was not saved.');
          }
        }}
      >
        <h2 className="text-sm font-bold"><T k="ui.advocacy.newApprovedPack" /></h2>
        <Input label={t('ui.advocacy.title')} value={title} onChange={(event) => setTitle(event.target.value)} required fullWidth />
        <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
          <T k="ui.advocacy.text" />
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            required
            rows={4}
            className="mt-1 w-full rounded-lg border border-slate-300 p-2.5 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </label>
        <Button size="sm" type="submit">
          <T k="ui.advocacy.savePack" />
        </Button>
      </form>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold"><T k="ui.advocacy.shareAPack" /></h2>
          {packs.length === 0 ? <EmptyState title={t('ui.advocacy.noPacksYet')} description={t('advocacy.saveAnApprovedPack')} /> : null}
          <select
            value={packId}
            onChange={(event) => setPackId(event.target.value)}
            className="w-full rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value=""><T k="ui.advocacy.chooseAPack" /></option>
            {packs.map((pack) => (
              <option key={pack.id} value={pack.id}>
                <T k={pack.title} />
              </option>
            ))}
          </select>
          <select
            value={accountId}
            onChange={(event) => setAccountId(event.target.value)}
            className="w-full rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value=""><T k="ui.advocacy.chooseAPersonalAdvocacyAccount" /></option>
            {accounts.map((account) => (
              <option key={account.id} value={account.id}>
                {account.provider} · {account.username}
              </option>
            ))}
          </select>
          <Button
            size="sm"
            disabled={!packId || !accountId}
            onClick={async () => {
              setNote(null);
              try {
                const result = await advocacyApi.share({ packId, socialProviderAccountId: accountId });
                setNote(
                  result.providerPublicationId
                    ? `Shared. Network id ${result.providerPublicationId}.`
                    : result.note || 'The network did not return a publication id.'
                );
                load();
              } catch (err: any) {
                setNote(err.message || 'The share did not publish.');
              }
            }}
          >
            <T k="ui.advocacy.shareNow" />
          </Button>
          <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
            <p className="text-xs text-slate-500"><T k="ui.advocacy.bindOneOfYourConnected" /></p>
            <select
              value={bindId}
              onChange={(event) => setBindId(event.target.value)}
              className="mt-2 w-full rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value=""><T k="ui.advocacy.yourConnectedAccounts" /></option>
              {mine.map((account) => (
                <option key={account.id} value={account.id}>
                  {account.provider} · {account.username}
                </option>
              ))}
            </select>
            <Button
              size="sm"
              className="mt-2"
              disabled={!bindId}
              onClick={async () => {
                try {
                  await advocacyApi.bindAccount(bindId, 'advocacy');
                  setNote('Account marked for advocacy.');
                  load();
                } catch (err: any) {
                  setNote(err.message || 'That account could not be bound.');
                }
              }}
            >
              <T k="ui.advocacy.useAsAdvocacyAccount" />
            </Button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-bold"><T k="ui.advocacy.leaderboard" /></h2>
          <p className="mt-1 text-xs text-slate-500"><T k="ui.advocacy.countsOnlySharesThatReceived" /></p>
          {leaders.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500"><T k="ui.advocacy.noRealSharesYet" /></p>
          ) : (
            <ul className="mt-4 space-y-2">
              {leaders.map((leader) => (
                <li key={leader.userId} className="flex justify-between text-sm">
                  <span>{leader.name}</span>
                  <span>{leader.shares}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
