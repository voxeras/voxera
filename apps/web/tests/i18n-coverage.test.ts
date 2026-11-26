import { en } from '../lib/i18n/en';
import { packs } from '../lib/i18n/packs';
import { completion } from '../lib/i18n/packs-completion';
import { translate } from '../lib/i18n';

const FULLY_SUPPORTED = ['es', 'pt', 'fr', 'hi'] as const;

describe('translations', () => {
  it.each(FULLY_SUPPORTED)('%s has every English string', (locale) => {
    const merged = { ...(packs as Record<string, Record<string, string>>)[locale], ...(completion as Record<string, Record<string, string>>)[locale] };
    const missing = Object.keys(en).filter((key) => !merged[key]);
    // New English strings must ship with translations for fully supported languages.
    expect(missing).toEqual([]);
  });

  it('keeps {placeholders} intact in every translation', () => {
    for (const [key, english] of Object.entries(en)) {
      const vars = english.match(/\{\w+\}/g) || [];
      for (const locale of FULLY_SUPPORTED) {
        const text = translate(locale, key);
        for (const variable of vars) expect(`${locale}:${key}:${text.includes(variable)}`).toBe(`${locale}:${key}:true`);
      }
    }
  });

  it('interpolates and falls back to English for regional gaps', () => {
    expect(translate('es', 'feedback.couldNotLoad', { what: 'tus informes' })).toBe('No pudimos cargar tus informes.');
    expect(translate('ta', 'feedback.tryAgain')).toBe('மீண்டும் முயல்க');
    expect(translate('ta', 'auth.verifyOk')).toBe(en['auth.verifyOk']);
  });
});
