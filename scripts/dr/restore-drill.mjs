// Backup restore drill (C2): dump a MongoDB database, restore it into a scratch database, check
// that every collection came back with the same number of documents, and time each step against
// the RTO in docs/disaster-recovery.md. Needs mongodump and mongorestore (MongoDB Database Tools).
//
//   node scripts/dr/restore-drill.mjs --source "$MONGODB_URI" --target mongodb://localhost:27017/voxera_restore_drill
//
// Options: --keep (leave the scratch database), --allow-remote-target (target isn't localhost),
// --report <file.md> (append the result as a Markdown table row).
// The target must be a different database from the source; it is dropped first and after.
import { spawn } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);
// The driver comes with mongoose (packages/db), so resolve it from there.
const mongoosePath = require.resolve('mongoose', { paths: [path.resolve('packages/db'), process.cwd()] });
const { MongoClient } = createRequire(mongoosePath)('mongodb');

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const source = arg('source') || process.env.MONGODB_URI;
const target = arg('target');
const keep = process.argv.includes('--keep');
const reportFile = arg('report');
const RTO_MINUTES = 60;

function dbName(uri) {
  const u = new URL(uri.replace(/^mongodb(\+srv)?:/, 'http:'));
  return decodeURIComponent(u.pathname.replace(/^\//, '')) || 'test';
}
function host(uri) {
  return new URL(uri.replace(/^mongodb(\+srv)?:/, 'http:')).hostname;
}

if (!source || !target) {
  console.error('Usage: node scripts/dr/restore-drill.mjs --source <mongodb uri> --target <scratch mongodb uri> [--keep] [--report file.md]');
  process.exit(2);
}
const srcDb = dbName(source);
const dstDb = dbName(target);
if (host(source) === host(target) && srcDb === dstDb) {
  console.error('Refusing: the target is the same database as the source.');
  process.exit(2);
}
if (!['localhost', '127.0.0.1', '::1'].includes(host(target)) && !process.argv.includes('--allow-remote-target')) {
  console.error('Refusing: the target is not on localhost. Pass --allow-remote-target for a scratch cluster.');
  process.exit(2);
}
if (/prod/i.test(dstDb)) {
  console.error('Refusing: the target database name looks like production.');
  process.exit(2);
}

function run(cmd, args) {
  return new Promise((resolve, reject) => {
    const p = spawn(cmd, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => (err += d));
    p.on('error', reject);
    p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} exited ${code}: ${err.split('\n').slice(-3).join(' ')}`))));
  });
}

async function counts(uri) {
  const client = new MongoClient(uri);
  await client.connect();
  try {
    const db = client.db(dbName(uri));
    const out = {};
    for (const c of await db.listCollections({}, { nameOnly: true }).toArray()) {
      if (c.name.startsWith('system.')) continue;
      out[c.name] = await db.collection(c.name).countDocuments();
    }
    return out;
  } finally {
    await client.close();
  }
}

async function dropTarget() {
  const client = new MongoClient(target);
  await client.connect();
  await client.db(dstDb).dropDatabase();
  await client.close();
}

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxera-drill-'));
const archive = path.join(dir, 'backup.archive.gz');
const timings = {};
const t = async (name, fn) => {
  const start = Date.now();
  const r = await fn();
  timings[name] = (Date.now() - start) / 1000;
  return r;
};

try {
  const before = await t('count source', () => counts(source));
  await dropTarget();
  await t('dump', () => run('mongodump', [`--uri=${source}`, `--archive=${archive}`, '--gzip', '--quiet']));
  // Live systems keep writing (health checks, jobs): count again so growth during the dump isn't
  // mistaken for data loss. A restored count anywhere between the two counts is consistent.
  const afterDump = await counts(source);
  const sizeMb = fs.statSync(archive).size / 1024 / 1024;
  await t('restore', () =>
    run('mongorestore', [`--uri=${target.replace(/\/[^/?]*(\?|$)/, '/$1')}`, `--archive=${archive}`, '--gzip', '--quiet', `--nsFrom=${srcDb}.*`, `--nsTo=${dstDb}.*`, '--drop'])
  );
  const after = await t('verify', () => counts(target));

  const mismatches = [];
  const changing = [];
  for (const [name, n] of Object.entries(before)) {
    const later = afterDump[name] ?? n;
    const lo = Math.min(n, later);
    const hi = Math.max(n, later);
    const got = after[name];
    if (got === undefined || got < lo || got > hi) mismatches.push(`${name}: expected ${lo === hi ? lo : `${lo}–${hi}`}, restored ${got ?? 'missing'}`);
    else if (lo !== hi) changing.push(`${name} (${lo}→${hi} while dumping, restored ${got})`);
  }
  const docs = Object.values(before).reduce((a, b) => a + b, 0);
  const total = timings.dump + timings.restore + timings.verify;
  const ok = mismatches.length === 0 && total / 60 < RTO_MINUTES;

  console.log(`\nRestore drill: ${srcDb} → ${dstDb}`);
  console.log(`  Collections: ${Object.keys(before).length}, documents: ${docs.toLocaleString('en-US')}, backup size: ${sizeMb.toFixed(1)} MB`);
  console.log(`  Dump ${timings.dump.toFixed(1)}s, restore ${timings.restore.toFixed(1)}s, verify ${timings.verify.toFixed(1)}s, total ${total.toFixed(1)}s (RTO ${RTO_MINUTES} min)`);
  console.log(mismatches.length ? `  MISMATCHES:\n    ${mismatches.join('\n    ')}` : '  Every collection restored with a consistent document count.');
  if (changing.length) console.log(`  Written to during the dump (expected on a live system): ${changing.join(', ')}`);
  console.log(ok ? '  PASS' : '  FAIL');

  if (reportFile) {
    const row = `| ${new Date().toISOString().slice(0, 10)} | ${host(source)} / ${srcDb} | ${Object.keys(before).length} | ${docs} | ${sizeMb.toFixed(1)} MB | ${timings.dump.toFixed(1)}s | ${timings.restore.toFixed(1)}s | ${total.toFixed(1)}s | ${ok ? 'Pass' : 'Fail'} |\n`;
    fs.appendFileSync(reportFile, row);
  }
  process.exitCode = ok ? 0 : 1;
} finally {
  if (!keep) await dropTarget().catch(() => undefined);
  fs.rmSync(dir, { recursive: true, force: true });
}
