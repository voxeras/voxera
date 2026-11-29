// Checks every translation file against English (apps/web/lib/i18n/messages/en.json):
// - no keys English doesn't have (stray or renamed keys),
// - no empty strings,
// - the same {placeholders} as English, so interpolation never breaks.
// Missing keys are allowed (they fall back to English) and reported as coverage.
// Used in CI and on Crowdin pull requests. Usage: node scripts/i18n-check.mjs [--json]
import fs from 'fs';
import path from 'path';

const here = path.dirname(new URL(import.meta.url).pathname);
/** Web UI strings, help articles and the mobile app; each folder has en.json plus one file per language. */
export const DIRS = {
  ui: path.resolve(here, '../lib/i18n/messages'),
  help: path.resolve(here, '../lib/help/messages'),
  mobile: path.resolve(here, '../../mobile/src/i18n/messages'),
};

export function checkMessages(en, packs) {
  const problems = [];
  const coverage = {};
  const vars = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');
  for (const [locale, pack] of Object.entries(packs)) {
    let translated = 0;
    for (const [key, value] of Object.entries(pack)) {
      if (!(key in en)) {
        problems.push(`${locale}: "${key}" isn't in en.json (stray or renamed key)`);
        continue;
      }
      if (typeof value !== 'string' || !value.trim()) {
        problems.push(`${locale}: "${key}" is empty`);
        continue;
      }
      if (vars(value) !== vars(en[key])) problems.push(`${locale}: "${key}" has placeholders [${vars(value)}], English has [${vars(en[key])}]`);
      translated++;
    }
    coverage[locale] = Math.round((translated / Object.keys(en).length) * 1000) / 10;
  }
  return { problems, coverage };
}

function load(dir) {
  const en = JSON.parse(fs.readFileSync(path.join(dir, 'en.json'), 'utf8'));
  const packs = {};
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('.json') && f !== 'en.json')) {
    packs[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
  }
  return { en, packs };
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const all = { problems: [], coverage: {} };
  for (const [name, dir] of Object.entries(DIRS)) {
    const { en, packs } = load(dir);
    const result = checkMessages(en, packs);
    all.problems.push(...result.problems.map((p) => `${name} ${p}`));
    all.coverage[name] = result.coverage;
    if (!process.argv.includes('--json')) {
      console.log(`${name}: ${Object.keys(en).length} English strings`);
      for (const [l, c] of Object.entries(result.coverage)) console.log(`  ${l}: ${c}% translated`);
    }
  }
  if (process.argv.includes('--json')) console.log(JSON.stringify(all));
  else for (const p of all.problems) console.log(`  PROBLEM ${p}`);
  if (all.problems.length) process.exit(1);
}
