/**
 * Mobile translations. One JSON file per language in ./messages, synced with Crowdin like the
 * web app (crowdin.yml). English is the source; a missing key falls back to English, then to the
 * key itself. Placeholders are written {name} and must survive translation (checked in CI).
 */
import en from './messages/en.json';
import es from './messages/es.json';
import pt from './messages/pt.json';
import fr from './messages/fr.json';
import hi from './messages/hi.json';
import bn from './messages/bn.json';
import ta from './messages/ta.json';
import te from './messages/te.json';
import or from './messages/or.json';
import gu from './messages/gu.json';
import kn from './messages/kn.json';
import ml from './messages/ml.json';

export type MessageKey = keyof typeof en;
type Messages = Partial<Record<MessageKey, string>>;

export const MESSAGES: Record<string, Messages> = { en, es, pt, fr, hi, bn, ta, te, or, gu, kn, ml };
export const LANGUAGES = Object.keys(MESSAGES);

/** Each language in its own script, for the language picker (not translated on purpose). */
export const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  es: 'Español',
  pt: 'Português',
  fr: 'Français',
  hi: 'हिन्दी',
  bn: 'বাংলা',
  ta: 'தமிழ்',
  te: 'తెలుగు',
  or: 'ଓଡ଼ିଆ',
  gu: 'ગુજરાતી',
  kn: 'ಕನ್ನಡ',
  ml: 'മലയാളം',
};

let currentLocale = 'en';

/** Fills {placeholders}; unknown ones are left as they are so a mistake is visible. */
export function interpolate(text: string, vars?: Record<string, string | number>) {
  if (!vars) return text;
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => (vars[name] === undefined ? whole : String(vars[name])));
}

export function translate(locale: string, key: MessageKey, vars?: Record<string, string | number>): string {
  const lang = (locale || 'en').split('-')[0].toLowerCase();
  const text = MESSAGES[lang]?.[key] || (en as Messages)[key] || key;
  return interpolate(text, vars);
}

export function t(key: MessageKey, vars?: Record<string, string | number>): string {
  return translate(currentLocale, key, vars);
}

export function getLocale(): string {
  return currentLocale;
}

export function applyLocale(locale: string): void {
  currentLocale = locale || 'en';
}
