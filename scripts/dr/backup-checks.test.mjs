// node --test scripts/dr/backup-checks.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { atlasChecks, digestHeader, parseDigestChallenge, s3Checks } from './backup-checks.mjs';

test('Atlas: passes a compliant schedule', () => {
  const r = atlasChecks(
    { backupEnabled: true, pitEnabled: true },
    { restoreWindowDays: 7, policies: [{ policyItems: [{ frequencyType: 'hourly', retentionUnit: 'days', retentionValue: 2 }, { frequencyType: 'daily', retentionUnit: 'months', retentionValue: 1 }] }] }
  );
  assert.ok(r.every((c) => c.ok), JSON.stringify(r));
});

test('Atlas: flags no PITR, a short window and short daily retention', () => {
  const r = atlasChecks({ backupEnabled: true, pitEnabled: false }, { restoreWindowDays: 2, policies: [{ policyItems: [{ frequencyType: 'daily', retentionUnit: 'days', retentionValue: 7 }] }] });
  assert.deepEqual(r.map((c) => c.ok), [true, false, false, false]);
});

test('S3: versioning, replication and old-version expiry', () => {
  const good = s3Checks({ Status: 'Enabled' }, { ReplicationConfiguration: { Rules: [{ Status: 'Enabled', Destination: { Bucket: 'arn:aws:s3:::dr' } }] } }, { Rules: [{ Status: 'Enabled', NoncurrentVersionExpiration: { NoncurrentDays: 30 } }] });
  assert.ok(good.every((c) => c.ok));
  const bad = s3Checks({}, null, { Rules: [{ Status: 'Enabled', NoncurrentVersionExpiration: { NoncurrentDays: 7 } }] });
  assert.deepEqual(bad.map((c) => c.ok), [false, false, false]);
});

test('digest auth matches RFC 2617 with qop=auth', () => {
  // RFC 2617 section 3.5 example.
  const challenge = 'Digest realm="testrealm@host.com", qop="auth,auth-int", nonce="dcd98b7102dd2f0e8b11d0f600bfb0c093", opaque="5ccc069c403ebaf9f0171e9517f40e41"';
  const c = parseDigestChallenge(challenge);
  assert.equal(c.realm, 'testrealm@host.com');
  const h = digestHeader({ username: 'Mufasa', password: 'Circle Of Life', method: 'GET', uri: '/dir/index.html', challenge: challenge.replace('auth,auth-int', 'auth'), cnonce: '0a4f113b', nc: '00000001' });
  assert.match(h, /response="6629fae49393a05397450978507c4ef1"/);
  assert.match(h, /opaque="5ccc069c403ebaf9f0171e9517f40e41"/);
});
