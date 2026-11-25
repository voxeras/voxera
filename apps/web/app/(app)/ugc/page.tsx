'use client';

import * as React from 'react';
import { Button, EmptyState, Spinner } from '@voxera/ui';
import { apiClient } from '../../../lib/api/client';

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
        <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">UGC rights</h1>
        <p className="mt-1 max-w-2xl text-sm text-slate-500">
          Listening matches whose author follower count was returned can be saved here. Permission is a typed checkbox.
          Republish only through normal compose. Empty if no matches have follower counts.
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
            <h2 className="text-sm font-bold">Candidates</h2>
            {candidates.length === 0 ? (
              <EmptyState
                title="No candidates"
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
                      {item.authorName || item.authorHandle} · {item.followersCount.toLocaleString()} followers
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
                      Save as UGC
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="space-y-3">
            <h2 className="text-sm font-bold">Saved assets</h2>
            {saved.length === 0 ? (
              <p className="text-xs text-slate-500">None saved yet.</p>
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
                      We have permission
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
