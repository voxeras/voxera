import fs from 'fs';
import path from 'path';
import { interpolate, LANGUAGES, LANGUAGE_NAMES, MESSAGES, translate } from '../src/i18n';
import { previewFor } from '../src/services/previews';
import { applyLocale } from '../src/i18n';

const en = MESSAGES.en as Record<string, string>;
const vars = (s: string) => (s.match(/\{\w+\}/g) || []).sort().join(',');

describe('mobile translations', () => {
  it('has the reviewed languages complete, with the same placeholders as English', () => {
    for (const lang of ['es', 'pt', 'fr', 'hi']) {
      const pack = MESSAGES[lang] as Record<string, string>;
      expect(Object.keys(en).filter((k) => !pack[k])).toEqual([]);
      for (const [k, v] of Object.entries(pack)) expect([k, vars(v)]).toEqual([k, vars(en[k])]);
    }
  });

  it('has no stray keys in any language, and names every language in its own script', () => {
    for (const lang of LANGUAGES) {
      expect(Object.keys(MESSAGES[lang]).filter((k) => !(k in en))).toEqual([]);
      expect(LANGUAGE_NAMES[lang]).toBeTruthy();
    }
  });

  it('fills placeholders, falls back to English, and handles region codes', () => {
    expect(interpolate('Open {name}', { name: 'Acme' })).toBe('Open Acme');
    expect(interpolate('Open {name}', {})).toBe('Open {name}');
    expect(translate('es-MX', 'tabs.home')).toBe('Inicio');
    expect(translate('ta', 'compose.offlineNeedDraft')).toBe(en['compose.offlineNeedDraft']);
    expect(translate('xx', 'home.pausedMany', { count: 3 })).toBe("3 posts are paused and won't publish until you resume.");
  });

  it('translates compose preview warnings', () => {
    applyLocale('fr');
    expect(previewFor('youtube', 'hi').warnings).toContain('YouTube nécessite une vidéo.');
    applyLocale('en');
    expect(previewFor('youtube', 'hi').warnings).toContain('YouTube needs a video.');
  });

  it('keeps English text out of screen labels and titles (use t())', () => {
    const src = path.resolve(__dirname, '../src');
    const files: string[] = [];
    const walk = (dir: string) => {
      for (const f of fs.readdirSync(dir)) {
        const p = path.join(dir, f);
        if (fs.statSync(p).isDirectory()) walk(p);
        else if (p.endsWith('.tsx')) files.push(p);
      }
    };
    walk(src);
    const offenders: string[] = [];
    for (const f of files) {
      fs.readFileSync(f, 'utf8')
        .split('\n')
        .forEach((line, i) => {
          if (/\b(title|subtitle|label|empty|accessibilityLabel)="[A-Za-z][^"]*\s[^"]*"/.test(line) || /\b(title|subtitle|label|empty)="[A-Z][a-z]+"/.test(line)) {
            offenders.push(`${path.relative(src, f)}:${i + 1}`);
          }
        });
    }
    expect(offenders).toEqual([]);
  });
});
