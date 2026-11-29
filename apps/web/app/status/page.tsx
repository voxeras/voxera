'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import Link from 'next/link';
import { fmt } from '../../lib/i18n/format';

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

type State = 'operational' | 'degraded' | 'outage' | 'unknown';
interface StatusData {
  updatedAt: string;
  target: number;
  overall: State;
  components: Array<{ id: string; name: string; state: State; uptime90d: number | null; history: Array<{ date: string; state: State | 'nodata'; uptime: number | null }> }>;
  incidents: Array<{ id: string; title: string; impact: string; status: string; components: string[]; startedAt: string; resolvedAt: string | null; updates: Array<{ status: string; body: string; at: string }> }>;
}

const BANNER: Record<State, { text: string; cls: string }> = {
  operational: { text: 'All systems operational', cls: 'bg-emerald-600' },
  degraded: { text: 'Some systems are degraded', cls: 'bg-amber-500' },
  outage: { text: 'We’re having an outage', cls: 'bg-red-600' },
  unknown: { text: 'Status is being checked', cls: 'bg-slate-500' },
};
const DOT: Record<string, string> = { operational: 'bg-emerald-500', degraded: 'bg-amber-400', outage: 'bg-red-500', unknown: 'bg-slate-300', nodata: 'bg-slate-200 dark:bg-slate-800' };
const LABEL: Record<State, string> = { operational: 'Operational', degraded: 'Degraded', outage: 'Outage', unknown: 'Unknown' };

/** Public status page: current state, 90-day uptime and incidents. No sign-in needed. */
export default function StatusPage() {
  const [data, setData] = React.useState<StatusData | null>(null);
  const [error, setError] = React.useState(false);

  React.useEffect(() => {
    let alive = true;
    const load = () =>
      fetch(`${API_ORIGIN}/api/v1/status`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((b) => alive && (setData(b.data), setError(false)))
        .catch(() => alive && setError(true));
    load();
    const t = setInterval(load, 60_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);

  const active = data?.incidents.filter((i) => i.status !== 'resolved') || [];
  const past = data?.incidents.filter((i) => i.status === 'resolved') || [];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-800 dark:bg-slate-950 dark:text-slate-200">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-6 py-4">
          <Link href="/" className="flex items-center gap-2 font-bold">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-indigo-600 text-xs font-black text-white">V</span>
            <T k="ui.status.voxeraStatus" />
          </Link>
          {data && <span className="text-xs text-slate-500"><T k="ui.status.updated" />{' '}{fmt.time(data.updatedAt)}</span>}
        </div>
      </header>
      <main className="mx-auto max-w-3xl space-y-8 px-6 py-10">
        {error && !data ? (
          <div role="alert" className="rounded-2xl bg-red-600 p-5 font-semibold text-white">
            <T k="ui.status.weCouldnTReachOur" />
          </div>
        ) : !data ? (
          <p className="text-sm text-slate-500"><T k="ui.status.checkingStatus" /></p>
        ) : (
          <>
            <div className={`rounded-2xl p-5 text-lg font-semibold text-white ${BANNER[data.overall].cls}`}>{BANNER[data.overall].text}</div>

            {active.map((i) => (
              <section key={i.id} className="rounded-2xl border border-amber-300 bg-amber-50 p-5 dark:border-amber-800 dark:bg-amber-950/30">
                <h2 className="font-semibold"><T k={i.title} /></h2>
                <ol className="mt-3 space-y-2 text-sm">
                  {[...i.updates].reverse().map((u, n) => (
                    <li key={n}>
                      <span className="font-semibold capitalize">{u.status}</span> · <span className="text-slate-500">{fmt.dateTime(u.at)}</span>
                      <p>{u.body}</p>
                    </li>
                  ))}
                </ol>
              </section>
            ))}

            <section className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {data.components.map((c) => (
                <div key={c.id} className="space-y-2 p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium">{c.name}</span>
                    <span className="flex items-center gap-2 text-sm">
                      <span className={`h-2.5 w-2.5 rounded-full ${DOT[c.state]}`} />
                      {LABEL[c.state]}
                    </span>
                  </div>
                  <div className="flex h-8 gap-[2px]" aria-label={`${c.name}: last 90 days`}>
                    {c.history.map((d) => (
                      <span
                        key={d.date}
                        title={`${d.date}: ${d.state === 'nodata' ? 'no data' : `${d.uptime}% uptime`}`}
                        className={`flex-1 rounded-sm ${DOT[d.state]}`}
                      />
                    ))}
                  </div>
                  <div className="flex justify-between text-xs text-slate-500">
                    <span>90 days ago</span>
                    <span>{c.uptime90d !== null ? `${c.uptime90d}% uptime (target ${data.target}%)` : 'Collecting data'}</span>
                    <span><T k="ui.status.today" /></span>
                  </div>
                </div>
              ))}
            </section>

            <section>
              <h2 className="mb-3 font-semibold"><T k="ui.status.pastIncidents14Days" /></h2>
              {past.length === 0 ? (
                <p className="text-sm text-slate-500"><T k="ui.status.noIncidentsReported" /></p>
              ) : (
                <ul className="space-y-3">
                  {past.map((i) => (
                    <li key={i.id} className="rounded-2xl border border-slate-200 bg-white p-4 text-sm dark:border-slate-800 dark:bg-slate-900">
                      <p className="font-semibold"><T k={i.title} /></p>
                      <p className="text-slate-500">
                        {fmt.dateTime(i.startedAt)} – {i.resolvedAt ? fmt.dateTime(i.resolvedAt) : 'ongoing'}
                      </p>
                      <p className="mt-1">{i.updates[i.updates.length - 1]?.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
