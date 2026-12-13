// Read-only check that production backups match the business continuity policy:
//   MongoDB Atlas: cloud backup and point-in-time restore on, restore window ≥ 7 days,
//                  daily snapshots kept ≥ 30 days.
//   S3 media:      versioning on, cross-region replication on, old versions kept ≥ 30 days.
// Changes nothing. Exits 1 if any check fails. Run it quarterly with the restore drill.
//
//   ATLAS_PUBLIC_KEY=… ATLAS_PRIVATE_KEY=… ATLAS_GROUP_ID=… ATLAS_CLUSTER=… \
//   S3_BUCKET=… S3_REGION=… AWS_ACCESS_KEY_ID=… AWS_SECRET_ACCESS_KEY=… \
//   node scripts/dr/check-backups.mjs [--json]
//
// Atlas needs an API key with Project Read Only. S3 needs s3:GetBucketVersioning,
// s3:GetReplicationConfiguration and s3:GetLifecycleConfiguration. A section whose
// settings are missing is reported as skipped.
import path from 'path';
import { createRequire } from 'module';
import { atlasChecks, digestHeader, s3Checks } from './backup-checks.mjs';

const env = process.env;
const json = process.argv.includes('--json');
const ATLAS = 'https://cloud.mongodb.com';
const ACCEPT = 'application/vnd.atlas.2023-01-01+json';

async function atlasGet(apiPath) {
  const url = `${ATLAS}${apiPath}`;
  const first = await fetch(url, { headers: { Accept: ACCEPT } });
  if (first.status !== 401) throw new Error(`Atlas ${apiPath}: expected a digest challenge, got HTTP ${first.status}`);
  const auth = digestHeader({ username: env.ATLAS_PUBLIC_KEY, password: env.ATLAS_PRIVATE_KEY, method: 'GET', uri: apiPath, challenge: first.headers.get('www-authenticate') });
  const res = await fetch(url, { headers: { Accept: ACCEPT, Authorization: auth } });
  if (!res.ok) throw new Error(`Atlas ${apiPath}: HTTP ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

async function checkAtlas() {
  const need = ['ATLAS_PUBLIC_KEY', 'ATLAS_PRIVATE_KEY', 'ATLAS_GROUP_ID', 'ATLAS_CLUSTER'];
  const missing = need.filter((k) => !env[k]);
  if (missing.length) return [{ check: 'MongoDB Atlas', ok: null, detail: `skipped: set ${missing.join(', ')}` }];
  const base = `/api/atlas/v2/groups/${encodeURIComponent(env.ATLAS_GROUP_ID)}/clusters/${encodeURIComponent(env.ATLAS_CLUSTER)}`;
  const [cluster, schedule] = await Promise.all([atlasGet(base), atlasGet(`${base}/backup/schedule`)]);
  return atlasChecks(cluster, schedule);
}

async function checkS3() {
  if (!env.S3_BUCKET) return [{ check: 'S3 media bucket', ok: null, detail: 'skipped: set S3_BUCKET' }];
  if (env.S3_ENDPOINT && !/amazonaws\.com/.test(env.S3_ENDPOINT)) return [{ check: 'S3 media bucket', ok: null, detail: `skipped: S3_ENDPOINT is ${env.S3_ENDPOINT} (not AWS)` }];
  // The AWS SDK comes with the API app.
  const require = createRequire(import.meta.url);
  const sdkPath = require.resolve('@aws-sdk/client-s3', { paths: [path.resolve('apps/api'), process.cwd()] });
  const { S3Client, GetBucketVersioningCommand, GetBucketReplicationCommand, GetBucketLifecycleConfigurationCommand } = require(sdkPath);
  const s3 = new S3Client({ region: env.S3_REGION || 'us-east-1' });
  const Bucket = env.S3_BUCKET;
  const absent = (codes) => (err) => {
    if (codes.includes(err?.name) || codes.includes(err?.Code)) return null;
    throw err;
  };
  const [versioning, replication, lifecycle] = await Promise.all([
    s3.send(new GetBucketVersioningCommand({ Bucket })),
    s3.send(new GetBucketReplicationCommand({ Bucket })).catch(absent(['ReplicationConfigurationNotFoundError'])),
    s3.send(new GetBucketLifecycleConfigurationCommand({ Bucket })).catch(absent(['NoSuchLifecycleConfiguration'])),
  ]);
  return s3Checks(versioning, replication, lifecycle);
}

const results = [];
for (const [name, run] of [['Atlas', checkAtlas], ['S3', checkS3]]) {
  try {
    results.push(...(await run()));
  } catch (err) {
    results.push({ check: name, ok: false, detail: err instanceof Error ? err.message : String(err) });
  }
}

if (json) console.log(JSON.stringify({ checkedAt: new Date().toISOString(), results }, null, 2));
else {
  for (const r of results) console.log(`${r.ok === null ? '–' : r.ok ? '✓' : '✗'} ${r.check}: ${r.detail}`);
  const failed = results.filter((r) => r.ok === false).length;
  console.log(failed ? `\n${failed} check(s) failed. Fix them in Atlas / AWS, then run this again.` : '\nNo failures.');
}
process.exit(results.some((r) => r.ok === false) ? 1 : 0);
