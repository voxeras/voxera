'use client';

import * as React from 'react';
import { translate } from '../lib/i18n';
import { browserErrorReporter } from '../lib/observability/error-reporter';

/**
 * Last-resort page when the root layout itself fails. It replaces the whole document, so
 * it can't use the app's providers: the language comes from the saved preference.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  React.useEffect(() => {
    void browserErrorReporter.capture(error, { level: 'fatal', tags: { kind: 'global-error', digest: error.digest } });
  }, [error]);
  const locale = typeof window === 'undefined' ? 'en' : localStorage.getItem('voxera-locale') || 'en';
  const t = (key: string) => translate(locale, key);
  return (
    <html lang={locale}>
      <body style={{ fontFamily: 'system-ui, sans-serif', display: 'grid', placeItems: 'center', minHeight: '100vh', margin: 0 }}>
        <main style={{ maxWidth: 420, padding: 24, textAlign: 'center' }}>
          <h1 style={{ fontSize: 20 }}>{t('errors.global.title')}</h1>
          <p style={{ color: '#475569' }}>{t('errors.global.body')}</p>
          <button onClick={reset} style={{ marginTop: 12, padding: '8px 16px', borderRadius: 8, border: '1px solid #cbd5e1', background: 'white', cursor: 'pointer' }}>
            {t('errors.global.retry')}
          </button>
        </main>
      </body>
    </html>
  );
}
