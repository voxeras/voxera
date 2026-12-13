// Point the Vercel web app at a new API address and redeploy production. local.sh runs this
// whenever the quick tunnel's address changes, so nobody has to edit Vercel by hand.
//
//   node deploy/vm/vercel-sync.mjs https://new-address.trycloudflare.com [--dry-run] [--no-wait]
//
// Reads from the environment (deploy/vm/.env via local.sh):
//   VERCEL_TOKEN    access token from vercel.com/account/tokens, scoped to the team
//   VERCEL_PROJECT  project name, e.g. voxera-web
//   VERCEL_TEAM     team slug, e.g. risingkinglalits-projects (omit for a personal account)
//   VERCEL_ENV_KEY  variable to set (default NEXT_PUBLIC_API_URL)
//   VERCEL_API_BASE only for tests (default https://api.vercel.com)

const args = process.argv.slice(2);
const url = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const wait = !args.includes('--no-wait');

const token = process.env.VERCEL_TOKEN;
const project = process.env.VERCEL_PROJECT;
const team = process.env.VERCEL_TEAM;
const key = process.env.VERCEL_ENV_KEY || 'NEXT_PUBLIC_API_URL';
const base = (process.env.VERCEL_API_BASE || 'https://api.vercel.com').replace(/\/$/, '');

function fail(message) {
  console.error(`vercel-sync: ${message}`);
  process.exit(1);
}

if (!url || !/^https:\/\/[^\s/]+$/.test(url)) fail('pass the new API address, e.g. https://name.trycloudflare.com');
if (!token || !project) fail('VERCEL_TOKEN and VERCEL_PROJECT must be set (see deploy/vm/README.md)');

async function api(method, path, body) {
  const sep = path.includes('?') ? '&' : '?';
  const full = `${base}${path}${team ? `${sep}slug=${encodeURIComponent(team)}` : ''}`;
  if (dryRun && method !== 'GET') {
    console.log(`[dry run] ${method} ${path} ${body ? JSON.stringify(body) : ''}`);
    return {};
  }
  const res = await fetch(full, {
    method,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(30_000),
  });
  const text = await res.text();
  let data;
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  if (!res.ok) fail(`${method} ${path} → HTTP ${res.status}: ${data?.error?.message || text.slice(0, 200)}`);
  return data;
}

const proj = await api('GET', `/v9/projects/${encodeURIComponent(project)}`);
if (!proj.id) fail(`project "${project}" not found`);

// 1. Set the variable for production (creates it or replaces the value).
await api('POST', `/v10/projects/${proj.id}/env?upsert=true`, {
  key,
  value: url,
  type: 'plain',
  target: ['production'],
});
console.log(`Set ${key}=${url} for production.`);

// 2. Redeploy the current production build so the new value is baked in.
const list = await api('GET', `/v6/deployments?projectId=${proj.id}&target=production&state=READY&limit=1`);
const current = list.deployments?.[0];
if (!current) fail('no ready production deployment to redeploy; deploy once from Vercel first');
const created = await api('POST', '/v13/deployments?forceNew=1', {
  name: proj.name || project,
  deploymentId: current.uid,
  target: 'production',
});
if (dryRun) process.exit(0);
console.log(`Redeploy started: https://${created.url} (from ${current.url})`);

// 3. Optionally wait until it's live (Next.js builds take a few minutes).
if (wait && created.id) {
  for (let i = 0; i < 60; i++) {
    await new Promise((r) => setTimeout(r, 10_000));
    const d = await api('GET', `/v13/deployments/${created.id}`);
    const state = d.readyState || d.status;
    if (state === 'READY') {
      console.log('Production redeploy is live.');
      process.exit(0);
    }
    if (state === 'ERROR' || state === 'CANCELED') fail(`redeploy ended in ${state}; see the Vercel dashboard`);
  }
  console.log('Still building after 10 minutes; it will go live when Vercel finishes.');
}
