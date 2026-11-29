/**
 * Monthly SOC 2 evidence from Render, which compliance platforms can't connect to directly:
 * services and their deploy settings, deploys this month (who/what/when), and the names of
 * environment variables (never their values), plus the workspace owners.
 *
 *   RENDER_API_KEY=… pnpm --filter @voxera/admin-api exec tsx src/scripts/render-evidence.ts [--month 2026-11]
 *
 * Writes docs/compliance/evidence/render-<month>.json.
 */
import fs from 'fs';
import path from 'path';

const API = 'https://api.render.com/v1';

type Fetch = typeof fetch;

async function get<T>(fetchImpl: Fetch, token: string, url: string): Promise<T> {
  const res = await fetchImpl(`${API}${url}`, { headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`Render API ${url} returned ${res.status}`);
  return (await res.json()) as T;
}

export async function collectRenderEvidence(token: string, month: string, fetchImpl: Fetch = fetch) {
  const start = new Date(`${month}-01T00:00:00Z`);
  const end = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + 1, 1));
  const owners = await get<Array<{ owner: { id: string; name: string; email?: string; type: string } }>>(fetchImpl, token, '/owners?limit=100');
  const services = await get<Array<{ service: Record<string, any> }>>(fetchImpl, token, '/services?limit=100');

  const out = [];
  for (const { service } of services) {
    const deploys = await get<Array<{ deploy: Record<string, any> }>>(fetchImpl, token, `/services/${service.id}/deploys?limit=100`);
    const envVars = await get<Array<{ envVar: { key: string } }>>(fetchImpl, token, `/services/${service.id}/env-vars?limit=100`).catch(() => []);
    out.push({
      id: service.id,
      name: service.name,
      type: service.type,
      repo: service.repo || null,
      branch: service.branch || null,
      autoDeploy: service.autoDeploy ?? null,
      suspended: service.suspended ?? null,
      envVarNames: envVars.map((e) => e.envVar.key).sort(),
      deploys: deploys
        .map((d) => d.deploy)
        .filter((d) => {
          const at = new Date(d.createdAt);
          return at >= start && at < end;
        })
        .map((d) => ({
          id: d.id,
          status: d.status,
          trigger: d.trigger || null,
          commit: d.commit ? { id: d.commit.id, message: String(d.commit.message || '').split('\n')[0]!.slice(0, 200) } : null,
          createdAt: d.createdAt,
          finishedAt: d.finishedAt || null,
        })),
    });
  }
  return {
    source: 'render',
    month,
    collectedAt: new Date().toISOString(),
    owners: owners.map((o) => ({ name: o.owner.name, email: o.owner.email || null, type: o.owner.type })),
    services: out,
  };
}

async function main() {
  const token = process.env.RENDER_API_KEY;
  if (!token) throw new Error('Set RENDER_API_KEY (Render → Account settings → API keys).');
  const i = process.argv.indexOf('--month');
  const month = i >= 0 ? process.argv[i + 1]! : new Date().toISOString().slice(0, 7);
  if (!/^\d{4}-\d{2}$/.test(month)) throw new Error('Use --month YYYY-MM');
  const evidence = await collectRenderEvidence(token, month);
  const dir = path.resolve(__dirname, '../../../../docs/compliance/evidence');
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `render-${month}.json`);
  fs.writeFileSync(file, JSON.stringify(evidence, null, 2) + '\n');
  // eslint-disable-next-line no-console
  console.log(`Wrote ${file}: ${evidence.services.length} services, ${evidence.services.reduce((n, s) => n + s.deploys.length, 0)} deploys.`);
}

if (require.main === module) {
  main().catch((err) => {
    // eslint-disable-next-line no-console
    console.error(err.message);
    process.exit(1);
  });
}
