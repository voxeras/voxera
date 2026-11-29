// Vulnerability gate for CI (SOC 2: vulnerability management).
// Fails when a production dependency has a high or critical advisory that isn't in
// security/audit-allowlist.json, or when a listed advisory is past its fix-by date.
// Usage: node scripts/security/audit-check.mjs [path/to/audit.json]
import { execFileSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../..');
const allowlist = JSON.parse(fs.readFileSync(path.join(root, 'security/audit-allowlist.json'), 'utf8'));

function loadAudit() {
  const file = process.argv[2];
  if (file) return JSON.parse(fs.readFileSync(file, 'utf8'));
  try {
    return JSON.parse(execFileSync('pnpm', ['audit', '--prod', '--json'], { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 }));
  } catch (err) {
    // pnpm audit exits non-zero when it finds anything; the JSON is still on stdout.
    if (err.stdout) return JSON.parse(err.stdout);
    throw err;
  }
}

export function checkAudit(audit, list, today = new Date().toISOString().slice(0, 10)) {
  const allowed = new Map(list.advisories.map((a) => [a.id, a]));
  const found = Object.values(audit.advisories || {}).filter((a) => a.severity === 'high' || a.severity === 'critical');
  const unlisted = found.filter((a) => !allowed.has(a.github_advisory_id));
  const overdue = found.map((a) => allowed.get(a.github_advisory_id)).filter((a) => a && a.fixBy < today);
  const fixed = list.advisories.filter((a) => !found.some((f) => f.github_advisory_id === a.id));
  return { found: found.length, unlisted, overdue, fixed };
}

if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  const result = checkAudit(loadAudit(), allowlist);
  console.log(`High/critical advisories in production dependencies: ${result.found} (${allowlist.advisories.length} reviewed).`);
  for (const a of result.fixed) console.log(`  fixed, remove from the allowlist: ${a.id} (${a.package})`);
  for (const a of result.overdue) console.log(`  OVERDUE since ${a.fixBy}: ${a.id} ${a.package} — ${a.title}`);
  for (const a of result.unlisted) console.log(`  NEW ${a.severity}: ${a.github_advisory_id} ${a.module_name} — ${a.title} (fix: ${a.patched_versions})`);
  if (result.unlisted.length || result.overdue.length) {
    console.log('\nFix these, or add them to security/audit-allowlist.json with a reason, mitigation and fix-by date (7 days critical, 30 days high).');
    process.exit(1);
  }
}
