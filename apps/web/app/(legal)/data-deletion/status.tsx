'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { fmt } from '../../../lib/i18n/format';

const API_ORIGIN = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000').replace(/\/+$/, '');

type Result =
  | { state: 'idle' }
  | { state: 'loading' }
  | { state: 'found'; kind: string; status: string; createdAt?: string; completedAt?: string }
  | { state: 'error'; message: string };

const STATUS_TEXT: Record<string, string> = {
  completed: 'Completed. The data we received from Meta for you has been deleted.',
  no_data: 'Completed. We held no data for you, so there was nothing to delete.',
  received: 'Received. We are processing it and will finish within 30 days.',
};

/** Looks up a Meta deletion confirmation code. */
export function DeletionStatus({ initialCode }: { initialCode: string }) {
  const { t } = useI18n();
  const [code, setCode] = React.useState(initialCode);
  const [result, setResult] = React.useState<Result>({ state: 'idle' });

  const lookup = React.useCallback(async (value: string) => {
    const clean = value.trim();
    if (!/^[A-Za-z0-9_-]{6,32}$/.test(clean)) {
      setResult({ state: 'error', message: 'That doesn’t look like a confirmation code. Check it and try again.' });
      return;
    }
    setResult({ state: 'loading' });
    try {
      const res = await fetch(`${API_ORIGIN}/api/v1/meta/data-deletion/${encodeURIComponent(clean)}`);
      const body = await res.json().catch(() => null);
      if (res.status === 404) setResult({ state: 'error', message: 'We couldn’t find a request with that code.' });
      else if (!res.ok || !body?.data) setResult({ state: 'error', message: 'We couldn’t check right now. Please try again later.' });
      else setResult({ state: 'found', ...body.data });
    } catch {
      setResult({ state: 'error', message: 'We couldn’t reach our servers. Check your connection and try again.' });
    }
  }, []);

  React.useEffect(() => {
    if (initialCode) void lookup(initialCode);
  }, [initialCode, lookup]);

  return (
    <div className="not-prose rounded-2xl border border-slate-200 p-5 dark:border-slate-800">
      <form
        className="flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          void lookup(code);
        }}
      >
        <label htmlFor="deletion-code" className="sr-only"><T k="ui.dataDeletionStatus.confirmationCode" /></label>
        <input
          id="deletion-code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder={t('ui.dataDeletionStatus.confirmationCode')}
          className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
        />
        <button type="submit" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-500">
          <T k="ui.dataDeletionStatus.checkStatus" />
        </button>
      </form>
      <div aria-live="polite" className="mt-3 text-sm">
        {result.state === 'loading' && <p className="text-slate-500"><T k="ui.dataDeletionStatus.checking" /></p>}
        {result.state === 'error' && <p className="text-red-600">{result.message}</p>}
        {result.state === 'found' && (
          <p className="text-slate-700 dark:text-slate-300">
            <strong>{result.kind === 'deauthorize' ? 'App removal' : 'Deletion request'}:</strong>{' '}
            {STATUS_TEXT[result.status] || result.status}
            {result.completedAt && <span className="text-slate-500"> ({fmt.date(result.completedAt)})</span>}
          </p>
        )}
      </div>
    </div>
  );
}
