import * as React from 'react';

type Toast = { id: number; tone: 'success' | 'error'; message: string };
let push: ((t: Omit<Toast, 'id'>) => void) | null = null;

/** Show a short message in the corner. Use instead of window.alert. */
export const notify = {
  success: (message: string) => push?.({ tone: 'success', message }),
  error: (message: string) => push?.({ tone: 'error', message }),
};

export function Toaster() {
  const [toasts, setToasts] = React.useState<Toast[]>([]);
  React.useEffect(() => {
    let next = 1;
    push = (t) => {
      const id = next++;
      setToasts((all) => [...all, { ...t, id }]);
      setTimeout(() => setToasts((all) => all.filter((x) => x.id !== id)), t.tone === 'error' ? 8000 : 4000);
    };
    return () => {
      push = null;
    };
  }, []);
  return (
    <div aria-live="polite" className="pointer-events-none fixed right-4 top-4 z-50 flex w-[min(92vw,380px)] flex-col gap-2">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.tone === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto rounded-xl border bg-white px-4 py-3 text-sm shadow-lg ${t.tone === 'error' ? 'border-red-200 text-red-800' : 'border-emerald-200 text-emerald-800'}`}
        >
          {t.message}
        </div>
      ))}
    </div>
  );
}
