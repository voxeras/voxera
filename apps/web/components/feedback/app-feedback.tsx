'use client';

import * as React from 'react';
import { useFeedback } from '../../lib/feedback/notify';
import { useI18n } from '../../lib/i18n/provider';

const TONE_STYLES = {
  success: 'border-emerald-200 bg-white text-emerald-800 dark:border-emerald-900/60 dark:bg-slate-900 dark:text-emerald-300',
  error: 'border-red-200 bg-white text-red-800 dark:border-red-900/60 dark:bg-slate-900 dark:text-red-300',
  info: 'border-slate-200 bg-white text-ink dark:border-slate-700 dark:bg-slate-900',
} as const;

/** Renders toasts and the confirmation dialog for notify() / confirmAction(). */
export function AppFeedback() {
  const { toasts, confirm, dismissToast } = useFeedback();
  const confirmButton = React.useRef<HTMLButtonElement>(null);
  const { t } = useI18n();

  const close = React.useCallback(
    (ok: boolean) => {
      confirm?.resolve(ok);
      useFeedback.setState({ confirm: null });
    },
    [confirm]
  );

  React.useEffect(() => {
    if (!confirm) return;
    confirmButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [confirm, close]);

  return (
    <>
      <div aria-live="polite" className="pointer-events-none fixed right-4 top-4 z-[60] flex w-[min(92vw,380px)] flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role={toast.tone === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto flex items-start gap-3 rounded-xl border px-4 py-3 text-sm shadow-lg ${TONE_STYLES[toast.tone]}`}
          >
            <span className="min-w-0 flex-1">{toast.message}</span>
            <button type="button" aria-label={t('feedback.dismiss')} className="opacity-50 hover:opacity-100" onClick={() => dismissToast(toast.id)}>
              ×
            </button>
          </div>
        ))}
      </div>

      {confirm && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/40 p-4" onClick={() => close(false)}>
          <div
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-message"
            className="w-full max-w-sm rounded-2xl border border-line bg-card p-6 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <h2 id="confirm-title" className="text-base font-semibold text-ink">
              {confirm.title || (confirm.destructive ? t('feedback.areYouSure') : t('feedback.pleaseConfirm'))}
            </h2>
            <p id="confirm-message" className="mt-2 text-sm text-ink/70">
              {confirm.message}
            </p>
            <div className="mt-6 flex justify-end gap-2">
              <button
                type="button"
                className="rounded-xl border border-line px-3 py-1.5 text-sm font-semibold text-ink hover:bg-canvas"
                onClick={() => close(false)}
              >
                {t('feedback.cancel')}
              </button>
              <button
                ref={confirmButton}
                type="button"
                className={`rounded-xl px-3 py-1.5 text-sm font-semibold text-white ${
                  confirm.destructive ? 'bg-red-600 hover:bg-red-500' : 'bg-indigo-600 hover:bg-indigo-500'
                }`}
                onClick={() => close(true)}
              >
                {confirm.confirmLabel || (confirm.destructive ? t('feedback.yesContinue') : t('feedback.confirm'))}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
