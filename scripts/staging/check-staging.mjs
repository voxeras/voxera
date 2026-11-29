// Smoke-checks a deployed staging (or production) from the outside. Read-only: it never signs in
// or writes anything.
//
//   node scripts/staging/check-staging.mjs \
//     --api https://voxera-api-staging.onrender.com \
//     --web https://staging.voxera.app \
//     --admin https://voxera-admin-staging.onrender.com \
//     --ops https://voxera-ops-staging.onrender.com
//
// Add --strict-legal to fail when the public legal pages still show [placeholders].
// Exits 1 when any check fails, so it can run after each staging deploy.

const arg = (name) => {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1]?.replace(/\/+$/, '') : undefined;
};
const api = arg('api');
const web = arg('web');
const admin = arg('admin');
const ops = arg('ops');
const strictLegal = process.argv.includes('--strict-legal');

if (!api && !web && !admin && !ops) {
  console.error('Usage: node scripts/staging/check-staging.mjs --api <url> --web <url> [--admin <url>] [--ops <url>] [--strict-legal]');
  process.exit(2);
}

const results = [];
const record = (area, name, ok, detail = '', warnOnly = false) => results.push({ area, name, ok, detail, warnOnly });

async function get(url, init = {}) {
  try {
    const res = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(20_000), ...init });
    const text = await res.text().catch(() => '');
    return { status: res.status, headers: res.headers, text };
  } catch (err) {
    return { status: 0, headers: new Headers(), text: '', error: err instanceof Error ? err.message : String(err) };
  }
}

const expectStatus = async (area, name, url, want, init) => {
  const r = await get(url, init);
  const ok = Array.isArray(want) ? want.includes(r.status) : r.status === want;
  record(area, name, ok, r.error || `HTTP ${r.status}`);
  return r;
};

if (api) {
  await expectStatus('API', 'Liveness /health/live', `${api}/health/live`, 200);
  const ready = await expectStatus('API', 'Readiness /health/ready (MongoDB, Redis)', `${api}/health/ready`, 200);
  if (ready.status && ready.status !== 200) record('API', 'Readiness detail', false, ready.text.slice(0, 200));
  const plans = await expectStatus('API', 'Public plan catalog', `${api}/api/v1/billing/plans?country=IN`, 200);
  if (plans.status === 200) record('API', 'Plan catalog returns INR prices', /"currency":"INR"/.test(plans.text), '');
  await expectStatus('API', 'Signed-out request is refused', `${api}/api/v1/organizations`, 401);
  await expectStatus('API', 'Stripe webhook rejects unsigned calls', `${api}/api/v1/webhooks/stripe`, [400, 401, 403], {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{}',
  });
  const live = await get(`${api}/health/live`);
  record('API', 'Header X-Content-Type-Options: nosniff', live.headers.get('x-content-type-options') === 'nosniff', live.headers.get('x-content-type-options') || 'missing');
  if (api.startsWith('https://')) {
    record('API', 'Header Strict-Transport-Security', Boolean(live.headers.get('strict-transport-security')), live.headers.get('strict-transport-security') || 'missing');
  }
  if (web) {
    const origin = new URL(web).origin;
    const pre = await get(`${api}/api/v1/organizations`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'GET' } });
    record('API', `CORS allows the web app (${origin})`, pre.headers.get('access-control-allow-origin') === origin, pre.headers.get('access-control-allow-origin') || 'no allow-origin header');
    const evil = await get(`${api}/api/v1/organizations`, { method: 'OPTIONS', headers: { Origin: 'https://evil.example', 'Access-Control-Request-Method': 'GET' } });
    record('API', 'CORS refuses other sites', evil.headers.get('access-control-allow-origin') !== 'https://evil.example', evil.headers.get('access-control-allow-origin') || 'refused');
  }
}

if (web) {
  await expectStatus('Web', 'Home page', `${web}/`, [200, 307, 308]);
  await expectStatus('Web', 'Status page', `${web}/status`, 200);
  await expectStatus('Web', 'Help center', `${web}/help`, 200);
  await expectStatus('Web', 'Image optimizer is blocked', `${web}/_next/image?url=%2Ffavicon.ico&w=64&q=75`, [400, 404]);
  for (const page of ['privacy', 'terms', 'data-deletion']) {
    const r = await expectStatus('Web', `Legal page /${page}`, `${web}/${page}`, 200);
    if (r.status === 200) {
      const placeholders = [...new Set((r.text.match(/\[(registered company name|registered address|privacy contact email|support email|governing law and courts)\]/g) || []))];
      record('Legal', `/${page} has company details filled in`, placeholders.length === 0, placeholders.length ? `still shows ${placeholders.join(', ')}` : '', !strictLegal);
      // Development uses clearly marked dummy details; they must not reach production.
      const dummy = /\(dummy\)|@example\.com/i.test(r.text);
      record('Legal', `/${page} uses real company details (not dummy)`, !dummy, dummy ? 'dummy details ("(dummy)" or example.com) are still shown' : '', !strictLegal);
    }
  }
}

if (admin) await expectStatus('Admin', 'Admin console /health', `${admin}/health`, 200);
if (ops) await expectStatus('Ops', 'Ops console /health', `${ops}/health`, 200);

let failed = 0;
let warned = 0;
let area = '';
const order = ['API', 'Web', 'Legal', 'Admin', 'Ops'];
results.sort((a, b) => order.indexOf(a.area) - order.indexOf(b.area));
for (const r of results) {
  if (r.area !== area) {
    area = r.area;
    console.log(`\n${area}`);
  }
  const mark = r.ok ? 'PASS' : r.warnOnly ? 'WARN' : 'FAIL';
  if (!r.ok && r.warnOnly) warned++;
  else if (!r.ok) failed++;
  console.log(`  ${mark}  ${r.name}${r.detail && !r.ok ? `  (${r.detail})` : ''}`);
}
console.log(`\n${results.length - failed - warned} passed, ${warned} warnings, ${failed} failed.`);
process.exit(failed ? 1 : 0);
