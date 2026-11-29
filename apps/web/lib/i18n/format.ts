import type { LocaleId } from './locales';

/**
 * Dates, times, numbers and money in the user's language. Indian languages use their -IN
 * locale (lakh/crore grouping); English follows the browser, so a US user sees 1,234,567 and an
 * Indian user 12,34,567. The provider calls setFormatLocale when the language changes.
 */
const INTL_LOCALE: Record<LocaleId, string | undefined> = {
  en: undefined,
  hi: 'hi-IN',
  ta: 'ta-IN',
  te: 'te-IN',
  gu: 'gu-IN',
  bn: 'bn-IN',
  ml: 'ml-IN',
  or: 'or-IN',
  kn: 'kn-IN',
  es: 'es',
  pt: 'pt-BR',
  fr: 'fr-FR',
};

let current: string | undefined;
const cache = new Map<string, Intl.NumberFormat | Intl.DateTimeFormat>();

export function setFormatLocale(locale: LocaleId) {
  current = INTL_LOCALE[locale];
  cache.clear();
}

export function intlLocaleFor(locale: LocaleId) {
  return INTL_LOCALE[locale];
}

function numberFormat(options: Intl.NumberFormatOptions) {
  const key = `n|${current}|${JSON.stringify(options)}`;
  let f = cache.get(key) as Intl.NumberFormat | undefined;
  if (!f) {
    f = new Intl.NumberFormat(current, options);
    cache.set(key, f);
  }
  return f;
}

function dateFormat(options: Intl.DateTimeFormatOptions) {
  const key = `d|${current}|${JSON.stringify(options)}`;
  let f = cache.get(key) as Intl.DateTimeFormat | undefined;
  if (!f) {
    f = new Intl.DateTimeFormat(current, options);
    cache.set(key, f);
  }
  return f;
}

function toDate(value: Date | string | number | null | undefined) {
  if (value === null || value === undefined || value === '') return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const fmt = {
  /** 12,34,567 / 1,234,567. Empty for missing values, so `fmt.number(x) || '0'` still works. */
  number(value: number | string | null | undefined, options: Intl.NumberFormatOptions = {}) {
    if (value === null || value === undefined || value === '') return '';
    const n = Number(value);
    return Number.isFinite(n) ? numberFormat({ maximumFractionDigits: 2, ...options }).format(n) : '';
  },
  /** 12.3K, 4.5M (or 12.3 हज़ार in Hindi). */
  compact(value: number | null | undefined) {
    if (value === null || value === undefined) return '';
    return numberFormat({ notation: 'compact', maximumFractionDigits: 1 }).format(value);
  },
  currency(value: number | null | undefined, currency: string, options: Intl.NumberFormatOptions = {}) {
    if (value === null || value === undefined || !Number.isFinite(value)) return '';
    try {
      return numberFormat({ style: 'currency', currency, ...options }).format(value);
    } catch {
      return `${currency} ${fmt.number(value)}`;
    }
  },
  percent(value: number | null | undefined, digits = 1) {
    if (value === null || value === undefined) return '';
    return numberFormat({ style: 'percent', maximumFractionDigits: digits }).format(value);
  },
  date(value: Date | string | number | null | undefined, style: 'short' | 'medium' | 'long' = 'medium') {
    const d = toDate(value);
    return d ? dateFormat({ dateStyle: style }).format(d) : '';
  },
  dateTime(value: Date | string | number | null | undefined) {
    const d = toDate(value);
    return d ? dateFormat({ dateStyle: 'medium', timeStyle: 'short' }).format(d) : '';
  },
  time(value: Date | string | number | null | undefined) {
    const d = toDate(value);
    return d ? dateFormat({ hour: '2-digit', minute: '2-digit' }).format(d) : '';
  },
};
