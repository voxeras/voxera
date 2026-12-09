// Counts hard-coded English UI text in pages and components, so translation progress is measurable.
// Heuristic: JSX text between tags, text props (placeholder, title, label, description, message…),
// and sentences built with template strings in JSX, that contain letters and aren't already going
// through t() / <T>. Example values (URLs, slugs, IDs) and TypeScript generics are not counted.
// Usage: pnpm --filter @voxera/web i18n:report [--top 30] [--list] [--json]
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dirs = ['app', 'components', 'features'];
const top = Number(process.argv[process.argv.indexOf('--top') + 1]) || 25;

function* walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(p);
    else if (p.endsWith('.tsx')) yield p;
  }
}

const textNode = />\s*([A-Za-z][^<>{}]*[A-Za-z.!?…])\s*</g;
const TEXT_PROPS = 'placeholder|title|aria-label|label|alt|description|subtitle|message|helperText|hint|tooltip|heading|emptyText|confirmText|confirmLabel|cancelText';
const textProp = new RegExp(`\\b(${TEXT_PROPS})="([^"]*[A-Za-z]{2,}[^"]*)"`, 'g');
/** `{`Two words or more ${x}`}` in JSX: a sentence built around a value. */
const templateText = /=\{`([^`]*[A-Za-z]{2,}\s+[A-Za-z]{2,}[^`]*)`\}|>\s*\{`([^`]*[A-Za-z]{2,}\s+[A-Za-z]{2,}[^`]*)`\}/g;

/** TypeScript caught between `>` and `<` (generics, arrow return types), not UI text. */
function looksLikeCode(text, src, index) {
  if (/[;=(){}\n]|\?\.|&&|\|\|/.test(text)) return true;
  if (src[index - 1] === '=') return true; // `=> Promise<…>`
  return /^[A-Za-z]+(\.[A-Za-z]+)+$/.test(text.trim()); // apiClient.get<…>
}

/** Example values in placeholders: URLs, paths, domains, slugs and IDs. They read the same in every language. */
function isExampleValue(value) {
  return !/\s/.test(value) && (/^(https?:\/\/|\/)/.test(value) || /^[a-z0-9][a-z0-9.\-_…]*$/i.test(value));
}

/** Template strings that are class names, URLs or keys rather than text. */
function isTemplateText(value) {
  if (/^(https?:|\/|#)/.test(value.trim())) return false;
  const words = value.replace(/\$\{[^}]*\}/g, ' ').match(/[A-Za-z]{2,}/g) || [];
  if (words.length < 2) return false;
  return !/^[\w\s:\-\[\]/.%]+$/.test(value.replace(/\$\{[^}]*\}/g, '')) || /[A-Z][a-z]+ [a-z]+/.test(value);
}

/** Every hard-coded string in one file's source, with its line. */
export function findHardCoded(src) {
  const found = [];
  const line = (i) => src.slice(0, i).split('\n').length;
  for (const m of src.matchAll(textNode)) {
    if (!/[a-z]{2,}/i.test(m[1]) || m[1].includes('=>') || looksLikeCode(m[1], src, m.index)) continue;
    found.push({ line: line(m.index), kind: 'text', value: m[1] });
  }
  for (const m of src.matchAll(textProp)) {
    if (isExampleValue(m[2])) continue;
    found.push({ line: line(m.index), kind: m[1], value: m[2] });
  }
  for (const m of src.matchAll(templateText)) {
    const value = m[1] ?? m[2];
    if (!isTemplateText(value)) continue;
    found.push({ line: line(m.index), kind: 'template', value });
  }
  return found;
}

// Privacy policy and terms are lawyer-reviewed English; they get translated only after legal review,
// as whole documents, not string by string.
const SKIP = [/\(legal\)\/(privacy|terms)\//];

const files = [];
let total = 0;
for (const d of dirs) {
  const abs = path.join(root, d);
  if (!fs.existsSync(abs)) continue;
  for (const file of walk(abs)) {
    if (SKIP.some((r) => r.test(path.relative(root, file)))) continue;
    const src = fs.readFileSync(file, 'utf8');
    const translated = (src.match(/\bt\(\s*['"`]/g) || []).length + (src.match(/<T\s+k=/g) || []).length;
    const found = findHardCoded(src);
    const count = found.length;
    if (count && process.argv.includes('--list')) for (const f of found) console.log(`${path.relative(root, file)}:${f.line}  ${f.kind}  ${JSON.stringify(f.value.slice(0, 160))}`);
    if (count) files.push({ file: path.relative(root, file), count, translated });
    total += count;
  }
}
files.sort((a, b) => b.count - a.count);
if (process.argv.includes('--json')) {
  console.log(JSON.stringify({ total, files: files.length }));
  process.exit(0);
}
console.log(`Hard-coded UI strings: ${total} across ${files.length} files.\n`);
console.log('Most to translate:');
for (const f of files.slice(0, top)) console.log(`${String(f.count).padStart(5)}  ${f.file}${f.translated ? `  (${f.translated} already via t())` : ''}`);
