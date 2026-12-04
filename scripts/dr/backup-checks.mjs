// Rules and helpers for check-backups.mjs, kept separate so they can be tested without network access.
import crypto from 'crypto';

/** Targets from docs/compliance/policies/business-continuity-policy.md. */
export const TARGETS = { restoreWindowDays: 7, dailyRetentionDays: 30, noncurrentVersionDays: 30 };

const DAYS = { days: 1, weeks: 7, months: 30, years: 365 };

/** Grades an Atlas cluster and its backup schedule. Each result: { check, ok, detail }. */
export function atlasChecks(cluster, schedule) {
  const out = [];
  out.push({ check: 'Atlas cloud backup on', ok: cluster?.backupEnabled === true || cluster?.providerBackupEnabled === true, detail: `backupEnabled=${cluster?.backupEnabled ?? cluster?.providerBackupEnabled}` });
  out.push({ check: 'Point-in-time restore on (RPO 15 minutes)', ok: cluster?.pitEnabled === true, detail: `pitEnabled=${cluster?.pitEnabled}` });
  const window = Number(schedule?.restoreWindowDays ?? 0);
  out.push({ check: `Restore window ≥ ${TARGETS.restoreWindowDays} days`, ok: window >= TARGETS.restoreWindowDays, detail: `${window} days` });
  const items = (schedule?.policies || []).flatMap((p) => p.policyItems || []);
  const daily = items.filter((i) => i.frequencyType === 'daily');
  const kept = Math.max(0, ...daily.map((i) => Number(i.retentionValue) * (DAYS[i.retentionUnit] || 0)));
  out.push({ check: `Daily snapshots kept ≥ ${TARGETS.dailyRetentionDays} days`, ok: kept >= TARGETS.dailyRetentionDays, detail: daily.length ? `${kept} days` : 'no daily policy' });
  return out;
}

/** Grades S3 versioning, replication and how long old versions are kept. */
export function s3Checks(versioning, replication, lifecycle) {
  const out = [];
  out.push({ check: 'S3 versioning on', ok: versioning?.Status === 'Enabled', detail: versioning?.Status || 'never enabled' });
  const rules = (replication?.ReplicationConfiguration?.Rules || []).filter((r) => r.Status === 'Enabled');
  out.push({ check: 'S3 cross-region replication on', ok: rules.length > 0, detail: rules.length ? rules.map((r) => r.Destination?.Bucket).join(', ') : 'no enabled rule' });
  const expiries = (lifecycle?.Rules || [])
    .filter((r) => r.Status === 'Enabled' && r.NoncurrentVersionExpiration?.NoncurrentDays)
    .map((r) => r.NoncurrentVersionExpiration.NoncurrentDays);
  const shortest = expiries.length ? Math.min(...expiries) : null;
  out.push({
    check: `Old versions kept ≥ ${TARGETS.noncurrentVersionDays} days`,
    ok: shortest === null ? versioning?.Status === 'Enabled' : shortest >= TARGETS.noncurrentVersionDays,
    detail: shortest === null ? 'no expiry rule (kept indefinitely)' : `${shortest} days`,
  });
  return out;
}

/** Parses a WWW-Authenticate: Digest header into its fields. */
export function parseDigestChallenge(header) {
  const fields = {};
  for (const m of String(header).replace(/^Digest\s+/i, '').matchAll(/(\w+)=(?:"([^"]*)"|([^,\s]*))/g)) fields[m[1]] = m[2] ?? m[3];
  return fields;
}

const md5 = (s) => crypto.createHash('md5').update(s).digest('hex');

/** Authorization header for HTTP Digest (qop=auth, MD5), as the Atlas Admin API requires for API keys. */
export function digestHeader({ username, password, method, uri, challenge, cnonce = crypto.randomBytes(8).toString('hex'), nc = '00000001' }) {
  const c = parseDigestChallenge(challenge);
  const ha1 = md5(`${username}:${c.realm}:${password}`);
  const ha2 = md5(`${method}:${uri}`);
  const response = c.qop ? md5(`${ha1}:${c.nonce}:${nc}:${cnonce}:auth:${ha2}`) : md5(`${ha1}:${c.nonce}:${ha2}`);
  const parts = [`username="${username}"`, `realm="${c.realm}"`, `nonce="${c.nonce}"`, `uri="${uri}"`, `response="${response}"`, 'algorithm=MD5'];
  if (c.qop) parts.push('qop=auth', `nc=${nc}`, `cnonce="${cnonce}"`);
  if (c.opaque) parts.push(`opaque="${c.opaque}"`);
  return `Digest ${parts.join(', ')}`;
}
