'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { Button, EmptyState, Spinner } from '@voxera/ui';
import { apiClient } from '../../../lib/api/client';
import { fmt } from '../../../lib/i18n/format';

interface UgcCandidate {
  id: string;
  provider: string;
  authorName?: string;
  authorHandle?: string;
  followersCount: number;
  content: string;
  url: string | null;
}

interface UgcAsset {
  id: string;
  matchId: string;
  provider: string;
  authorName: string;
  authorHandle: string;
  followersCount: number;
  content: string;
  url: string | null;
  hasPermission: boolean;
}

export default function UgcPage() {
  const { t } = useI18n();
  const [candidates, setCandidates] = React.useState<UgcCandidate[]>([]);
  const [saved, setSaved] = React.useState<UgcAsset[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [note, setNote] = React.useState<string | null>(null);

  const load = React.useCallback(() => {
    setLoading(true);
    Promise.all([
      apiClient.get<UgcCandidate[]>('/api/v1/ugc/candidates').catch(() => []),
      apiClient.get<UgcAsset[]>('/api/v1/ugc').catch(() => []),
    ])
      .then(([nextCandidates, nextSaved]) => {
        setCandidates(nextCandidates);
        setSaved(nextSaved);
      })
      .finally(() => setLoading(false));
  }, []);

  React.useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white"><T k="nav.ugc" /></h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          <T k="ui.ugc.listeningMatchesWhoseAuthorFollower" />
        </p>
      </div>
      {note ? <p className="text-xs text-slate-500">{note}</p> : null}
      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <Spinner size="md" color="primary" />
        </div>
      ) : (
        <>
          <section className="space-y-3">
            <h2 className="text-sm font-bold"><T k="ui.ugc.candidates" /></h2>
            {candidates.length === 0 ? (
              <EmptyState
                title={t('ui.ugc.noCandidates')}
                description="No listening matches have a follower count from the network."
              />
            ) : (
              <ul className="space-y-3">
                {candidates.map((item) => (
                  <li
                    key={item.id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <p className="text-sm font-bold text-slate-900 dark:text-white">
                      {item.authorName || item.authorHandle} · {fmt.number(item.followersCount)} followers
                    </p>
                    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{item.content}</p>
                    <Button
                      size="sm"
                      className="mt-3"
                      type="button"
                      onClick={async () => {
                        try {
                          await apiClient.post('/api/v1/ugc', { matchId: item.id, hasPermission: false });
                          setNote('Saved. Mark permission before you republish.');
                          load();
                        } catch (err: any) {
                          setNote(err.message || 'That mention could not be saved.');
                        }
                      }}
                    >
                      <T k="ui.ugc.saveAsUgc" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-bold"><T k="ui.ugc.savedAssets" /></h2>
            {saved.length === 0 ? (
              <p className="text-xs text-slate-500"><T k="ui.ugc.noneSavedYet" /></p>
            ) : (
              <ul className="space-y-3">
                {saved.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-start justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div>
                      <p className="text-sm font-bold">
                        {item.authorName} @{item.authorHandle}
                      </p>
                      <p className="text-sm text-slate-600 dark:text-slate-300">{item.content}</p>
                    </div>
                    <label className="flex items-center gap-2 text-xs text-slate-600">
                      <input
                        type="checkbox"
                        checked={item.hasPermission}
                        onChange={async (event) => {
                          try {
                            await apiClient.post('/api/v1/ugc', {
                              matchId: item.matchId,
                              hasPermission: event.target.checked,
                            });
                            load();
                          } catch (err: any) {
                            setNote(err.message || 'Permission was not saved.');
                          }
                        }}
                      />
                      <T k="ui.ugc.weHavePermission" />
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
