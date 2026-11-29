'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useParams } from 'next/navigation';
import { Button } from '@voxera/ui';
import { BrandedHeader, PoweredBy, type PublicBranding } from '@/components/public/branding';

interface ClientApproval {
  status: string;
  title: string;
  text: string;
  organizationName: string;
  branding?: PublicBranding;
  contentVersion: number;
}

export default function ClientApprovalPage() {
  const { t } = useI18n();
  const params = useParams<{ token: string }>();
  const token = params.token;
  const [item, setItem] = React.useState<ClientApproval | null>(null);
  const [comment, setComment] = React.useState('');
  const [error, setError] = React.useState<string | null>(null);
  const [done, setDone] = React.useState<string | null>(null);
  const base = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';

  React.useEffect(() => {
    if (!token) return;
    fetch(`${base}/api/v1/public/approvals/${encodeURIComponent(token)}`)
      .then(async (response) => {
        const json = await response.json();
        if (!response.ok) throw new Error(json.error?.message || json.message || 'This link is not valid');
        setItem(json.data);
      })
      .catch((err: Error) => setError(err.message));
  }, [base, token]);

  const decide = async (action: 'approved' | 'changes_requested') => {
    setError(null);
    const response = await fetch(`${base}/api/v1/public/approvals/${encodeURIComponent(token)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action, comment }),
    });
    const json = await response.json();
    if (!response.ok) {
      setError(json.error?.message || json.message || 'The decision could not be saved');
      return;
    }
    setDone(json.data.status);
    setItem((current) => (current ? { ...current, status: json.data.status } : current));
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-16">
      <BrandedHeader branding={item?.branding} fallbackName={item?.organizationName} />
      <h1 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-white">{item?.title || 'Client approval'}</h1>
      {error ? <p className="mt-4 text-sm text-rose-600">{error}</p> : null}
      {item ? (
        <div className="mt-6 space-y-4">
          <p className="whitespace-pre-wrap rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-200">
            {item.text || 'This post has no caption yet.'}
          </p>
          <p className="text-xs text-slate-500"><T k="ui.approveToken.version" />{' '}{item.contentVersion} · {item.status}</p>
          {item.status === 'pending' && !done ? (
            <>
              <textarea
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={3}
                placeholder={t('ui.approveToken.noteForTheTeam')}
                className="w-full rounded-xl border border-slate-200 bg-transparent px-3 py-2 text-sm dark:border-slate-700"
              />
              <div className="flex gap-2">
                <Button onClick={() => decide('approved')}><T k="ui.reddit.approve" /></Button>
                <Button variant="outline" onClick={() => decide('changes_requested')}>
                  <T k="ui.approveToken.requestChanges" />
                </Button>
              </div>
            </>
          ) : (
            <p className="text-sm text-slate-600 dark:text-slate-300"><T k="ui.approveToken.recordedAs" />{' '}{done || item.status}.</p>
          )}
          <a
            className="inline-flex text-sm font-semibold text-indigo-600"
            href={`${base}/api/v1/public/approvals/${encodeURIComponent(token)}/report`}
          >
            <T k="ui.approveToken.downloadBrandedReport" />
          </a>
        </div>
      ) : !error ? (
        <p className="mt-6 text-sm text-slate-500"><T k="ui.approveToken.loadingThePost" /></p>
      ) : null}
      <PoweredBy branding={item?.branding} />
    </main>
  );
}
