import { en, type MessageKey } from './en';
import { packs } from './packs';
import { completion } from './packs-completion';
import { isLocaleId, type LocaleId } from './locales';

export type { LocaleId, MessageKey };
export { LOCALES, isLocaleId } from './locales';

const catalogs: Record<LocaleId, Record<MessageKey, string>> = {
  en,
  hi: { ...en, ...packs.hi, ...completion.hi },
  es: { ...en, ...packs.es, ...completion.es },
  pt: { ...en, ...packs.pt, ...completion.pt },
  fr: { ...en, ...packs.fr, ...completion.fr },
  ta: { ...en, ...packs.ta, ...completion.ta },
  te: { ...en, ...packs.te, ...completion.te },
  gu: { ...en, ...packs.gu, ...completion.gu },
  bn: { ...en, ...packs.bn, ...completion.bn },
  ml: { ...en, ...packs.ml, ...completion.ml },
  or: { ...en, ...packs.or, ...completion.or },
  kn: { ...en, ...packs.kn, ...completion.kn },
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
