// Inbox ingest: signed Meta webhooks for comment events, the way a busy Page receives them.
// Needs META_APP_SECRET (the staging app's secret) and PAGE_ID (a Page connected in staging).
import http from 'k6/http';
import crypto from 'k6/crypto';
import { check } from 'k6';
import { BASE } from './lib.js';

export const options = {
  scenarios: {
    burst: { executor: 'ramping-arrival-rate', startRate: 10, timeUnit: '1s', preAllocatedVUs: 50, maxVUs: 300, stages: [{ duration: '1m', target: 100 }, { duration: '2m', target: 300 }, { duration: '1m', target: 0 }] },
  },
  // Webhooks must be acknowledged fast; processing happens on the queue.
  thresholds: { http_req_failed: ['rate<0.005'], http_req_duration: ['p(95)<250'] },
};

export default function () {
  const id = `${__VU}_${__ITER}_${Date.now()}`;
  const body = JSON.stringify({
    object: 'page',
    entry: [
      {
        id: __ENV.PAGE_ID,
        time: Math.floor(Date.now() / 1000),
        changes: [
          {
            field: 'feed',
            value: { item: 'comment', verb: 'add', comment_id: `lt_${id}`, post_id: `${__ENV.PAGE_ID}_lt`, message: `Load test comment ${id}`, from: { id: `lt_user_${__VU}`, name: 'Load Test' }, created_time: Math.floor(Date.now() / 1000) },
          },
        ],
      },
    ],
  });
  const signature = `sha256=${crypto.hmac('sha256', __ENV.META_APP_SECRET, body, 'hex')}`;
  const res = http.post(`${BASE}/api/v1/webhooks/meta`, body, { headers: { 'Content-Type': 'application/json', 'X-Hub-Signature-256': signature } });
  check(res, { 'accepted': (r) => r.status === 200 });
}
