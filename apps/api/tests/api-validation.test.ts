import http from 'http';
import { createApp } from '../src/app';

describe('API Server Integration & Validation (Item 6 Validation)', () => {
  let server: http.Server;
  let baseUrl: string;

  beforeAll((done) => {
    // Set minimal environment variables for test
    process.env.NODE_ENV = 'test';
    process.env.PORT = '0';
    process.env.MONGODB_URI = 'mongodb://localhost:27017/voxera_test';
    process.env.REDIS_URL = 'redis://localhost:6379';
    process.env.JWT_SECRET = 'a'.repeat(64);
    process.env.ENCRYPTION_KEYS = JSON.stringify({ '1': 'b'.repeat(64) });
    process.env.ENCRYPTION_ACTIVE_KEY_VERSION = '1';

    const app = createApp();
    server = app.listen(0, () => {
      const address = server.address();
      if (address && typeof address === 'object') {
        baseUrl = `http://127.0.0.1:${address.port}`;
      }
      done();
    });
  });

  afterAll((done) => {
    if (server) {
      server.close(done);
    } else {
      done();
    }
  });

  it('GET /health returns 200 and standard health payload', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.status).toBe(200);

    const body = await res.json();
    expect(body.success).toBe(true);
    expect(body.data.status).toBe('ok');
    expect(body.data.uptime).toBeDefined();
    expect(body.data.version).toBeDefined();
    expect(body.data.timestamp).toBeDefined();
  });

  it('GET /health/ready returns service readiness probe status', async () => {
    const res = await fetch(`${baseUrl}/health/ready`);
    // Will return 200 or 503 depending on live db connection, but must return valid probe structure
    expect([200, 503]).toContain(res.status);

    const body = await res.json();
    expect(body.data).toBeDefined();
    expect(body.data.mongodb).toBeDefined();
    expect(body.data.redis).toBeDefined();
    expect(body.data.timestamp).toBeDefined();
  });

  it('Generates and preserves X-Request-Id header', async () => {
    // 1. Auto-generated request ID
    const res1 = await fetch(`${baseUrl}/health`);
    const reqId1 = res1.headers.get('x-request-id');
    expect(reqId1).toBeDefined();
    expect(reqId1).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);

    // 2. Preserved custom request ID
    const customId = 'client-trace-123456';
    const res2 = await fetch(`${baseUrl}/health`, {
      headers: { 'X-Request-Id': customId },
    });
    expect(res2.headers.get('x-request-id')).toBe(customId);
  });

  it('Applies security headers (Helmet)', async () => {
    const res = await fetch(`${baseUrl}/health`);
    expect(res.headers.get('x-content-type-options')).toBe('nosniff');
    expect(res.headers.get('x-frame-options')).toBe('SAMEORIGIN');
  });

  it('Returns structured error response on 404 Not Found', async () => {
    const res = await fetch(`${baseUrl}/api/v1/non-existent-route`);
    expect(res.status).toBe(404);

    const body = await res.json();
    expect(body.success).toBe(false);
    expect(body.error.code).toBe('NOT_FOUND');
    expect(body.error.message).toContain('Cannot GET /api/v1/non-existent-route');
    expect(body.error.requestId).toBeDefined();
  });
});
