'use client';

import * as React from 'react';
import { authApi } from '../api/auth';
import { useAuthStore } from '../auth/auth-store';
import { translate, formatWhen, isLocaleId, LOCALES, type LocaleId } from './index';
import { setFormatLocale } from './format';

interface I18nValue {
  locale: LocaleId;
  setLocale: (locale: LocaleId) => void;
  t: (key: string, vars?: Record<string, string>) => string;
  formatDate: (date: Date) => string;
}

const I18nContext = React.createContext<I18nValue | null>(null);

function applyLocale(locale: LocaleId) {
  setFormatLocale(locale);
  document.documentElement.lang = locale;
  document.documentElement.dataset.locale = locale;
  const script = LOCALES.find((item) => item.id === locale)?.script || 'latin';
  document.documentElement.dataset.script = script;
}

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const user = useAuthStore((state) => state.user);
  const setUser = useAuthStore((state) => state.setUser);
  const [locale, setLocaleState] = React.useState<LocaleId>('en');

  const setLocale = React.useCallback(
    (next: LocaleId, persist = true) => {
      setLocaleState(next);
      localStorage.setItem('voxera-locale', next);
      applyLocale(next);
      if (!persist || !user) return;
      authApi
        .updatePreferences({ locale: next })
        .then((result) => setUser({ ...user, ...result.user, locale: next }))
        .catch(() => undefined);
    },
    [setUser, user]
  );

  React.useEffect(() => {
    const saved = localStorage.getItem('voxera-locale');
    const initial = isLocaleId(saved) ? saved : 'en';
    setLocaleState(initial);
    applyLocale(initial);
  }, []);

  React.useEffect(() => {
    const fromUser = user && 'locale' in user ? user.locale : undefined;
    if (isLocaleId(fromUser) && fromUser !== locale) {
      setLocaleState(fromUser);
      localStorage.setItem('voxera-locale', fromUser);
      applyLocale(fromUser);
    }
  }, [user, locale]);

  const value = React.useMemo<I18nValue>(
    () => ({
      locale,
      setLocale: (next) => setLocale(next, true),
      t: (key, vars) => translate(locale, key, vars),
      formatDate: (date) => formatWhen(locale, date),
    }),
    [locale, setLocale]
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = React.useContext(I18nContext);
  if (!value) {
    return {
      locale: 'en' as LocaleId,
      setLocale: () => undefined,
      t: (key: string, vars?: Record<string, string>) => translate('en', key, vars),
      formatDate: (date: Date) => formatWhen('en', date),
    };
  }
  return value;
}
