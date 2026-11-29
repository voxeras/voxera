// Scheduling throughput: create a draft and schedule a post a year out (it never actually publishes).
// Needs SANDBOX_ACCOUNT_ID: a connected test account in the staging workspace.
// Clean up afterwards: cancel publications tagged "loadtest" (see README).
import http from 'k6/http';
import { check } from 'k6';
import { BASE, login, standardThresholds } from './lib.js';

export const options = {
  scenarios: {
    schedule: { executor: 'constant-arrival-rate', rate: Number(__ENV.RATE || 20), timeUnit: '1s', duration: __ENV.DURATION || '3m', preAllocatedVUs: 50, maxVUs: 200 },
  },
  thresholds: { ...standardThresholds, 'http_req_duration{name:schedule}': ['p(95)<800'] },
};

export function setup() {
  return { headers: login() };
}

export default function ({ headers }) {
  const content = http.post(`${BASE}/api/v1/content`, JSON.stringify({ title: `loadtest ${__VU}-${__ITER}`, contentType: 'post', tags: ['loadtest'] }), { headers, tags: { name: 'create_content' } });
  if (!check(content, { 'content created': (r) => r.status === 201 || r.status === 200 })) return;
  const contentId = content.json().data._id;
  const pub = http.post(
    `${BASE}/api/v1/publications/content/${contentId}`,
    JSON.stringify({ socialProviderAccountId: __ENV.SANDBOX_ACCOUNT_ID, targetType: 'post', content: { text: `Load test ${__VU}-${__ITER}` }, mediaAssetIds: [], providerOptions: {} }),
    { headers, tags: { name: 'create_publication' } }
  );
  if (!check(pub, { 'publication created': (r) => r.status === 201 || r.status === 200 })) return;
  const at = new Date(Date.now() + 365 * 86400000).toISOString();
  const sched = http.post(`${BASE}/api/v1/publications/${pub.json().data._id}/schedule`, JSON.stringify({ scheduledAt: at, timezone: 'UTC' }), { headers, tags: { name: 'schedule' } });
  check(sched, { 'scheduled': (r) => r.status < 300 });
}
