// Shared helpers for Voxera k6 load tests. Run against STAGING only.
import http from 'k6/http';
import { check, fail } from 'k6';

export const BASE = (__ENV.API_URL || 'http://localhost:4000').replace(/\/$/, '');

/** Signs in a test user and returns headers with the token and tenant. */
export function login() {
  const res = http.post(`${BASE}/api/v1/auth/login`, JSON.stringify({ email: __ENV.LOADTEST_EMAIL, password: __ENV.LOADTEST_PASSWORD }), {
    headers: { 'Content-Type': 'application/json' },
  });
  if (!check(res, { 'login 200': (r) => r.status === 200 })) fail(`login failed: ${res.status} ${res.body}`);
  const body = res.json();
  const token = body.data.accessToken || body.data.tokens?.accessToken;
  return {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${token}`,
    'x-organization-id': __ENV.ORG_ID,
    'x-workspace-id': __ENV.WORKSPACE_ID,
  };
}

export const standardThresholds = {
  http_req_failed: ['rate<0.01'],
  http_req_duration: ['p(95)<500', 'p(99)<1500'],
};
