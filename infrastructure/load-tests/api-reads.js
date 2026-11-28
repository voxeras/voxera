// Mixed dashboard reads: the traffic of many users with Voxera open.
// k6 run -e API_URL=https://api-staging... -e LOADTEST_EMAIL=... -e LOADTEST_PASSWORD=... -e ORG_ID=... -e WORKSPACE_ID=... api-reads.js
import http from 'k6/http';
import { check, sleep } from 'k6';
import { BASE, login, standardThresholds } from './lib.js';

export const options = {
  scenarios: {
    browse: { executor: 'ramping-vus', startVUs: 0, stages: [{ duration: '1m', target: 50 }, { duration: '3m', target: 200 }, { duration: '1m', target: 0 }] },
  },
  thresholds: standardThresholds,
};

export function setup() {
  return { headers: login() };
}

export default function ({ headers }) {
  const from = new Date(Date.now() - 7 * 86400000).toISOString();
  const to = new Date(Date.now() + 30 * 86400000).toISOString();
  const res = http.batch([
    ['GET', `${BASE}/api/v1/publications/calendar?from=${from}&to=${to}`, null, { headers, tags: { name: 'calendar' } }],
    ['GET', `${BASE}/api/v1/inbox/conversations?limit=25`, null, { headers, tags: { name: 'inbox' } }],
    ['GET', `${BASE}/api/v1/notifications/unread-count`, null, { headers, tags: { name: 'unread' } }],
    ['GET', `${BASE}/api/v1/status`, null, { tags: { name: 'status' } }],
  ]);
  res.forEach((r) => check(r, { 'status < 400': (x) => x.status < 400 }));
  sleep(Math.random() * 3 + 1);
}
