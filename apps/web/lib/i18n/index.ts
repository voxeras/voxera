import { en, type MessageKey } from './en';
import hi from './messages/hi.json';
import es from './messages/es.json';
import pt from './messages/pt.json';
import fr from './messages/fr.json';
import ta from './messages/ta.json';
import te from './messages/te.json';
import gu from './messages/gu.json';
import bn from './messages/bn.json';
import ml from './messages/ml.json';
import or from './messages/or.json';
import kn from './messages/kn.json';
import { isLocaleId, type LocaleId } from './locales';

export type { LocaleId, MessageKey };
export { LOCALES, isLocaleId } from './locales';

type Pack = Partial<Record<MessageKey, string>>;

/** Translations by language, from ./locales/*.json. Missing keys fall back to English. */
export const PACKS: Record<Exclude<LocaleId, 'en'>, Pack> = { hi, es, pt, fr, ta, te, gu, bn, ml, or, kn };

const catalogs = Object.fromEntries([
  ['en', en],
  ...Object.entries(PACKS).map(([id, pack]) => [id, { ...en, ...pack }]),
]) as Record<LocaleId, Record<MessageKey, string>>;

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
