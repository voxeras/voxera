// Counts hard-coded English UI text in pages and components, so translation progress is measurable.
// Heuristic: JSX text between tags, and common text props (placeholder, title, aria-label, label),
// that contain letters and aren't already going through t() / <T>.
// Usage: pnpm --filter @voxera/web i18n:report [--top 30]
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
const textProp = /\b(placeholder|title|aria-label|label)="([^"]*[A-Za-z]{2,}[^"]*)"/g;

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
    let count = 0;
    for (const m of src.matchAll(textNode)) if (/[a-z]{2,}/i.test(m[1]) && !m[1].includes('=>')) count++;
    for (const _ of src.matchAll(textProp)) count++;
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
