import { create } from 'zustand';

/**
 * In-app replacements for window.alert / window.confirm. Browser dialogs block the page,
 * can't be styled, and are suppressed in some embedded browsers, so users miss them.
 */

export type ToastTone = 'success' | 'error' | 'info';
export interface Toast {
  id: number;
  tone: ToastTone;
  message: string;
}

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  destructive?: boolean;
}

interface FeedbackState {
  toasts: Toast[];
  confirm: (ConfirmOptions & { resolve: (ok: boolean) => void }) | null;
  dismissToast: (id: number) => void;
}

let nextId = 1;

export const useFeedback = create<FeedbackState>((set) => ({
  toasts: [],
  confirm: null,
  dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((toast) => toast.id !== id) })),
}));

function push(tone: ToastTone, message: unknown) {
  const text = typeof message === 'string' ? message : message instanceof Error ? message.message : String(message ?? '');
  if (!text) return;
  const id = nextId++;
  useFeedback.setState((state) => ({ toasts: [...state.toasts.slice(-3), { id, tone, message: text }] }));
  setTimeout(() => useFeedback.getState().dismissToast(id), tone === 'error' ? 8000 : 4500);
}

export const notify = {
  success: (message: unknown) => push('success', message),
  error: (message: unknown) => push('error', message),
  info: (message: unknown) => push('info', message),
};

/** Promise-based in-app confirmation. Resolves false if dismissed. */
export function confirmAction(options: ConfirmOptions | string): Promise<boolean> {
  const opts = typeof options === 'string' ? { message: options } : options;
  return new Promise((resolve) => {
    // Only one confirmation at a time; a new one cancels the previous.
    useFeedback.getState().confirm?.resolve(false);
    useFeedback.setState({
      confirm: {
        ...opts,
        destructive: opts.destructive ?? /delete|remove|revoke|disable|cancel|disconnect|reset|purge|terminate/i.test(opts.message),
        resolve,
      },
    });
  });
}
