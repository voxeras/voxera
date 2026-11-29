import { execFileSync } from 'child_process';
import path from 'path';
import { en } from '../lib/i18n/en';
import { PACKS, translate } from '../lib/i18n';

const FULLY_SUPPORTED = ['es', 'pt', 'fr', 'hi'] as const;

describe('translations', () => {
  it('every language file matches English: no stray keys, no empty strings, same {placeholders}', () => {
    const out = execFileSync(process.execPath, [path.join(__dirname, '../scripts/i18n-check.mjs'), '--json'], { encoding: 'utf8' });
    const { problems } = JSON.parse(out) as { problems: string[] };
    expect(problems).toEqual([]);
  });

  it.each(FULLY_SUPPORTED)('%s is at least 95% translated (new strings arrive through Crowdin)', (locale) => {
    const translated = Object.keys(en).filter((k) => (PACKS[locale] as Record<string, string>)[k]).length;
    expect(translated / Object.keys(en).length).toBeGreaterThanOrEqual(0.95);
  });

  it('interpolates and falls back to English for regional gaps', () => {
    expect(translate('es', 'feedback.couldNotLoad', { what: 'tus informes' })).toBe('No pudimos cargar tus informes.');
    expect(translate('ta', 'feedback.tryAgain')).toBe('மீண்டும் முயல்க');
    expect(translate('ta', 'auth.verifyOk')).toBe(en['auth.verifyOk']);
  });
});
