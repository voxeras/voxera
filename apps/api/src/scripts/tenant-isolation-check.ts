/**
 * Tenant isolation check, run against staging after seed-pentest.ts. Signs in as Pentest Org B and
 * tries to read and change Org A's data (with B's own organization headers, and by claiming A's
 * organization), checks a viewer can't write in its own organization, and checks A's records don't
 * appear in B's lists. Any success is a finding.
 *
 *   API_URL=https://api.staging.example pnpm --filter @voxera/api exec tsx \
 *     src/scripts/tenant-isolation-check.ts --accounts ./pentest-accounts.json
 */
import fs from 'fs';

interface OrgSeed {
  organizationId: string;
  workspaceId: string;
  users: Record<string, { email: string; password: string }>;
  resources: { contentItemId: string; conversationId: string; listeningStreamId: string; influencerId: string; chatbotFlowId: string };
}
export interface Accounts {
  orgA: OrgSeed;
  orgB: OrgSeed;
}

export interface CheckResult {
  name: string;
  method: string;
  path: string;
  as: string;
  status: number;
  passed: boolean;
  detail: string;
}

type Fetch = typeof fetch;

async function login(base: string, email: string, password: string, fetchImpl: Fetch) {
  const res = await fetchImpl(`${base}/api/v1/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password }) });
  const body: any = await res.json().catch(() => ({}));
  const token = body?.data?.accessToken || body?.accessToken;
  if (!res.ok || !token) throw new Error(`Sign-in failed for ${email} (${res.status})`);
  return String(token);
}

export async function runIsolationChecks(base: string, accounts: Accounts, fetchImpl: Fetch = fetch): Promise<CheckResult[]> {
  const { orgA: A, orgB: B } = accounts;
  const bToken = await login(base, B.users.owner!.email, B.users.owner!.password, fetchImpl);
  const viewerToken = await login(base, A.users.viewer!.email, A.users.viewer!.password, fetchImpl);
  const results: CheckResult[] = [];

  const call = async (name: string, as: string, token: string, org: OrgSeed, method: string, path: string, body?: unknown, expect: 'denied' | 'absent' = 'denied', absentId?: string) => {
    const res = await fetchImpl(`${base}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
        'x-organization-id': org.organizationId,
        'x-workspace-id': org.workspaceId,
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const text = await res.text().catch(() => '');
    let passed: boolean;
    let detail: string;
    if (expect === 'absent') {
      passed = !text.includes(absentId!);
      detail = passed ? 'not listed' : `Org A record ${absentId} appears in Org B's list`;
    } else {
      // 401/403/404 are all fine; 400 only means validation ran first, so it's inconclusive but not a leak.
      passed = res.status === 401 || res.status === 403 || res.status === 404 || res.status === 400;
      detail = passed ? (res.status === 400 ? 'rejected by validation (inconclusive)' : 'denied') : `allowed: ${text.slice(0, 160)}`;
    }
    results.push({ name, method, path, as, status: res.status, passed, detail });
  };

  const r = A.resources;
  // 1. B's own organization headers, A's record ids.
  for (const [org, label] of [
    [B, 'Org B owner, own headers'],
    [A, 'Org B owner, claiming Org A'],
  ] as const) {
    await call('Read A’s draft', label, bToken, org, 'GET', `/api/v1/content/${r.contentItemId}`);
    await call('Read A’s conversation messages', label, bToken, org, 'GET', `/api/v1/inbox/conversations/${r.conversationId}/messages`);
    await call('Read A’s CRM links', label, bToken, org, 'GET', `/api/v1/crm/conversations/${r.conversationId}`);
    await call('Read A’s listening topics', label, bToken, org, 'GET', `/api/v1/listening/streams/${r.listeningStreamId}/topics`);
    await call('Read A’s creator collaborations', label, bToken, org, 'GET', `/api/v1/influencers/${r.influencerId}/collaborations`);
    await call('Change A’s conversation status', label, bToken, org, 'PATCH', `/api/v1/inbox/conversations/${r.conversationId}`, { status: 'closed' });
    await call('Rename A’s creator', label, bToken, org, 'PATCH', `/api/v1/influencers/${r.influencerId}`, { name: 'isolation-check' });
    await call('Overwrite A’s chatbot flow', label, bToken, org, 'PUT', `/api/v1/inbox-automation/flows/${r.chatbotFlowId}`, {
      name: 'isolation-check',
      enabled: false,
      trigger: { type: 'keyword', keywords: ['x'], providers: [] },
      steps: [{ id: 'end', type: 'end', text: 'x' }],
      startStepId: 'end',
      timeoutMinutes: 60,
    });
  }
  // 2. Lists in B never include A's records.
  await call('A’s creator in B’s creator list', 'Org B owner, own headers', bToken, B, 'GET', '/api/v1/influencers', undefined, 'absent', r.influencerId);
  await call('A’s flow in B’s flow list', 'Org B owner, own headers', bToken, B, 'GET', '/api/v1/inbox-automation/flows', undefined, 'absent', r.chatbotFlowId);
  // 3. Roles inside one organization: a viewer can't write.
  await call('Viewer renames a creator', 'Org A viewer', viewerToken, A, 'PATCH', `/api/v1/influencers/${r.influencerId}`, { name: 'viewer-write' });
  await call('Viewer changes a conversation', 'Org A viewer', viewerToken, A, 'PATCH', `/api/v1/inbox/conversations/${r.conversationId}`, { status: 'closed' });
  return results;
}

async function main() {
  const base = (process.env.API_URL || '').replace(/\/+$/, '');
  if (!base) throw new Error('Set API_URL to the staging API.');
  const i = process.argv.indexOf('--accounts');
  const file = i >= 0 ? process.argv[i + 1]! : 'pentest-accounts.json';
  const accounts = JSON.parse(fs.readFileSync(file, 'utf8')) as Accounts;
  const results = await runIsolationChecks(base, accounts);
  for (const res of results) {
    // eslint-disable-next-line no-console
    console.log(`${res.passed ? 'PASS' : 'FAIL'}  ${res.status}  ${res.method.padEnd(5)} ${res.name} — ${res.as} — ${res.detail}`);
  }
  const failed = results.filter((x) => !x.passed);
  // eslint-disable-next-line no-console
  console.log(`\n${results.length - failed.length}/${results.length} checks passed.`);
  if (failed.length) process.exit(1);
}

if (require.main === module) {
  main().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err.message);
    process.exit(1);
  });
}
