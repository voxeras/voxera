import { en, type MessageKey } from './en';
import { packs } from './packs';
import { isLocaleId, type LocaleId } from './locales';

export type { LocaleId, MessageKey };
export { LOCALES, isLocaleId } from './locales';

const catalogs: Record<LocaleId, Record<MessageKey, string>> = {
  en,
  hi: { ...en, ...packs.hi },
  es: { ...en, ...packs.es },
  pt: { ...en, ...packs.pt },
  fr: { ...en, ...packs.fr },
  ta: { ...en, ...packs.ta },
  te: { ...en, ...packs.te },
  gu: { ...en, ...packs.gu },
  bn: { ...en, ...packs.bn },
  ml: { ...en, ...packs.ml },
  or: { ...en, ...packs.or },
  kn: { ...en, ...packs.kn },
};

export function translate(locale: string, key: string, vars?: Record<string, string>): string {
  const id: LocaleId = isLocaleId(locale) ? locale : 'en';
  const table = catalogs[id];
  const raw = (key in table ? table[key as MessageKey] : undefined) || (key in en ? en[key as MessageKey] : key);
  if (!vars) return raw;
  return raw.replace(/\{(\w+)\}/g, (_, name) => vars[name] ?? '');
}

export function formatWhen(locale: string, date: Date): string {
  const id = isLocaleId(locale) ? locale : 'en';
  return new Intl.DateTimeFormat(id, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}
