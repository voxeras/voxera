// Loads a translation agency's delivery into the message files (web UI, help, mobile).
//
//   node scripts/i18n-import.mjs <file-or-folder> [--target ui|help|mobile] [--lang xx]
//                                [--keep-existing] [--dry-run] [--strict]
//
// Accepted files:
//   - <lang>.json: flat { key: text }. The target is --target, or guessed from the keys.
//   - .csv with a header row: `key`, optional `target`, optional `en` (the English the agency
//     translated), then one column per language code. Quoted fields and commas are fine.
// Every string is checked before it is written: the key must exist in English, the text must
// not be empty, {placeholders} must match English, and when the file carries the English it
// was translated from, that English must still be current (otherwise the string is stale and
// skipped, so an old delivery can't overwrite a newer source). Accepted strings replace what's
// there (the agency's review wins) unless --keep-existing is given. Files are written in
// English key order. Run `node scripts/i18n-check.mjs` afterwards; CI does too.
import fs from 'fs';
import path from 'path';
import { DIRS } from './i18n-check.mjs';

const vars = (s) => (String(s).match(/\{\w+\}/g) || []).sort().join(',');

/** Minimal RFC 4180 CSV parser: quotes, doubled quotes, commas and newlines inside quotes. */
export function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') {
        field += '"';
        i++;
      } else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') {
      row.push(field);
      field = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && src[i + 1] === '\n') i++;
      row.push(field);
      if (row.some((f) => f !== '')) rows.push(row);
      row = [];
      field = '';
    } else field += c;
  }
  row.push(field);
  if (row.some((f) => f !== '')) rows.push(row);
  return rows;
}

/**
 * Merges incoming strings for one language into the existing pack.
 * Returns the new pack plus what happened to each string.
 */
export function mergeTranslations(en, existing, incoming, { keepExisting = false, sourceEnglish = {} } = {}) {
  const next = { ...existing };
  const report = { added: 0, updated: 0, unchanged: 0, rejected: [] };
  for (const [key, raw] of Object.entries(incoming)) {
    const text = typeof raw === 'string' ? raw.trim() : '';
    if (!(key in en)) {
      report.rejected.push({ key, reason: 'not in English (stray or renamed key)' });
      continue;
    }
    if (!text) {
      report.rejected.push({ key, reason: 'empty' });
      continue;
    }
    if (vars(text) !== vars(en[key])) {
      report.rejected.push({ key, reason: `placeholders [${vars(text)}] differ from English [${vars(en[key])}]` });
      continue;
    }
    if (sourceEnglish[key] !== undefined && sourceEnglish[key].trim() !== en[key].trim()) {
      report.rejected.push({ key, reason: 'stale: English changed after this was translated' });
      continue;
    }
    if (next[key] === text) report.unchanged++;
    else if (next[key] && keepExisting) report.unchanged++;
    else {
      if (next[key]) report.updated++;
      else report.added++;
      next[key] = text;
    }
  }
  const ordered = {};
  for (const key of Object.keys(en)) if (next[key]) ordered[key] = next[key];
  return { pack: ordered, report };
}

function loadEn(target) {
  return JSON.parse(fs.readFileSync(path.join(DIRS[target], 'en.json'), 'utf8'));
}

function guessTarget(keys) {
  let best = null;
  let bestHits = 0;
  for (const target of Object.keys(DIRS)) {
    const en = loadEn(target);
    const hits = keys.filter((k) => k in en).length;
    if (hits > bestHits) {
      best = target;
      bestHits = hits;
    }
  }
  return best;
}

/** Reads one delivered file into { target: { lang: { strings, sourceEnglish } } }. */
function readDelivery(file, opts) {
  const out = {};
  const put = (target, lang, key, text, english) => {
    if (!target || !lang || lang === 'en') return;
    out[target] ??= {};
    out[target][lang] ??= { strings: {}, sourceEnglish: {} };
    out[target][lang].strings[key] = text;
    if (english !== undefined && english !== '') out[target][lang].sourceEnglish[key] = english;
  };
  if (file.endsWith('.json')) {
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    const lang = opts.lang || path.basename(file, '.json').toLowerCase().split(/[-_]/)[0];
    const target = opts.target || guessTarget(Object.keys(data));
    for (const [k, v] of Object.entries(data)) put(target, lang, k, v);
  } else if (file.endsWith('.csv')) {
    const [header, ...rows] = parseCsv(fs.readFileSync(file, 'utf8'));
    const cols = header.map((h) => h.trim().toLowerCase());
    const keyCol = cols.indexOf('key');
    if (keyCol < 0) throw new Error(`${file}: the header needs a "key" column`);
    const targetCol = cols.indexOf('target');
    const enCol = cols.indexOf('en');
    const langCols = cols.map((c, i) => ({ c, i })).filter(({ c, i }) => i !== keyCol && i !== targetCol && i !== enCol && /^[a-z]{2}([-_][a-z]{2})?$/.test(c));
    const fallbackTarget = opts.target || guessTarget(rows.map((r) => r[keyCol]));
    for (const r of rows) {
      const key = (r[keyCol] || '').trim();
      if (!key) continue;
      const target = (targetCol >= 0 && r[targetCol]?.trim()) || fallbackTarget;
      for (const { c, i } of langCols) put(target, c.split(/[-_]/)[0], key, r[i] ?? '', enCol >= 0 ? r[enCol] : undefined);
    }
  }
  return out;
}

function main() {
  const args = process.argv.slice(2);
  const opts = {
    target: args.includes('--target') ? args[args.indexOf('--target') + 1] : null,
    lang: args.includes('--lang') ? args[args.indexOf('--lang') + 1] : null,
    keepExisting: args.includes('--keep-existing'),
    dryRun: args.includes('--dry-run'),
    strict: args.includes('--strict'),
  };
  const input = args.find((a, i) => !a.startsWith('--') && !['--target', '--lang'].includes(args[i - 1]));
  if (!input) {
    console.error('Usage: node scripts/i18n-import.mjs <file-or-folder> [--target ui|help|mobile] [--lang xx] [--keep-existing] [--dry-run] [--strict]');
    process.exit(2);
  }
  if (opts.target && !DIRS[opts.target]) throw new Error(`Unknown target "${opts.target}" (ui, help or mobile)`);
  const files = fs.statSync(input).isDirectory()
    ? fs.readdirSync(input).filter((f) => /\.(json|csv)$/.test(f)).map((f) => path.join(input, f))
    : [input];

  let rejected = 0;
  for (const file of files) {
    const delivery = readDelivery(file, opts);
    for (const [target, langs] of Object.entries(delivery)) {
      const en = loadEn(target);
      for (const [lang, { strings, sourceEnglish }] of Object.entries(langs)) {
        const packFile = path.join(DIRS[target], `${lang}.json`);
        const existing = fs.existsSync(packFile) ? JSON.parse(fs.readFileSync(packFile, 'utf8')) : {};
        const { pack, report } = mergeTranslations(en, existing, strings, { keepExisting: opts.keepExisting, sourceEnglish });
        rejected += report.rejected.length;
        const coverage = Math.round((Object.keys(pack).length / Object.keys(en).length) * 1000) / 10;
        console.log(`${path.basename(file)} → ${target}/${lang}: ${report.added} added, ${report.updated} updated, ${report.unchanged} unchanged, ${report.rejected.length} rejected (${coverage}% translated)`);
        for (const r of report.rejected.slice(0, 20)) console.log(`    skipped ${r.key}: ${r.reason}`);
        if (report.rejected.length > 20) console.log(`    … and ${report.rejected.length - 20} more`);
        if (!opts.dryRun) fs.writeFileSync(packFile, JSON.stringify(pack, null, 2) + '\n');
      }
    }
  }
  if (opts.dryRun) console.log('Dry run: nothing was written.');
  if (opts.strict && rejected) process.exit(1);
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) main();
