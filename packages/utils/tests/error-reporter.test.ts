import { ErrorReporter, errorReporterFromEnv, parseDsn, parseStack, reportProcessErrors } from '../src/error-reporter';

const DSN = 'https://abc123@o1.ingest.sentry.io/4567';

describe('parseDsn', () => {
  it('builds the envelope URL and key', () => {
    expect(parseDsn(DSN)).toEqual({ key: 'abc123', envelopeUrl: 'https://o1.ingest.sentry.io/api/4567/envelope/' });
    expect(parseDsn('https://k@errors.example.com/glitch/12')).toEqual({ key: 'k', envelopeUrl: 'https://errors.example.com/glitch/api/12/envelope/' });
  });
  it('returns null for empty or malformed values', () => {
    expect(parseDsn('')).toBeNull();
    expect(parseDsn(undefined)).toBeNull();
    expect(parseDsn('https://o1.ingest.sentry.io/4567')).toBeNull();
    expect(parseDsn('not a url')).toBeNull();
  });
});

describe('parseStack', () => {
  it('reads V8 and Firefox frames, oldest first, and hides home folders', () => {
    const frames = parseStack(
      ['Error: boom', '    at inner (/Users/someone/voxera/apps/api/src/x.ts:10:5)', '    at /app/node_modules/express/lib/router.js:1:2', 'outer@https://voxera.app/_next/chunk.js:3:4'].join('\n')
    );
    expect(frames).toHaveLength(3);
    expect(frames[2]).toMatchObject({ function: 'inner', filename: '/app/voxera/apps/api/src/x.ts', lineno: 10, colno: 5, in_app: true });
    expect(frames[1]).toMatchObject({ in_app: false });
    expect(frames[0]).toMatchObject({ function: 'outer', lineno: 3 });
  });
});

describe('ErrorReporter', () => {
  it('does nothing without a DSN', async () => {
    const fetchImpl = jest.fn();
    const r = new ErrorReporter({ service: 'api', fetchImpl: fetchImpl as never });
    expect(r.enabled).toBe(false);
    expect(await r.capture(new Error('x'))).toBe(false);
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it('sends a Sentry envelope with tags, redacted extra data and auth header', async () => {
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const redact = jest.fn(<T>(v: T) => ({ ...(v as object), token: '[REDACTED]' }) as T);
    const r = new ErrorReporter({ dsn: DSN, service: 'worker', environment: 'production', release: 'abc', fetchImpl: fetchImpl as never, redact });
    expect(await r.capture(new TypeError('bad thing'), { tags: { queue: 'publishing', skip: undefined }, extra: { token: 'secret' }, user: { id: 'u1', organizationId: 'o1' } })).toBe(true);
    const [url, init] = fetchImpl.mock.calls[0];
    expect(url).toBe('https://o1.ingest.sentry.io/api/4567/envelope/');
    expect(init.headers['X-Sentry-Auth']).toContain('sentry_key=abc123');
    const [header, item, event] = (init.body as string).split('\n').map((l) => JSON.parse(l));
    expect(header.event_id).toBe(event.event_id);
    expect(item).toEqual({ type: 'event' });
    expect(event).toMatchObject({
      level: 'error',
      environment: 'production',
      release: 'abc',
      tags: { service: 'worker', queue: 'publishing' },
      user: { id: 'u1', organization_id: 'o1' },
      extra: { token: '[REDACTED]' },
      exception: { values: [{ type: 'TypeError', value: 'bad thing' }] },
    });
    expect(event.tags).not.toHaveProperty('skip');
  });

  it('dedupes the same error and caps events per minute', async () => {
    let now = 1_000_000;
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const r = new ErrorReporter({ dsn: DSN, service: 'api', fetchImpl: fetchImpl as never, maxPerMinute: 2, now: () => now });
    const same = new Error('same');
    expect(await r.capture(same)).toBe(true);
    expect(await r.capture(same)).toBe(false);
    expect(await r.capture(new Error('other'))).toBe(true);
    expect(await r.capture(new Error('third'))).toBe(false);
    now += 61_000;
    expect(await r.capture(same)).toBe(true);
    expect(fetchImpl).toHaveBeenCalledTimes(3);
  });

  it('never throws when the endpoint fails', async () => {
    const r = new ErrorReporter({ dsn: DSN, service: 'api', fetchImpl: jest.fn().mockRejectedValue(new Error('offline')) as never });
    await expect(r.capture('string error')).resolves.toBe(false);
  });

  it('reads settings from the environment', () => {
    const r = errorReporterFromEnv('api', { SENTRY_DSN: DSN, NODE_ENV: 'production', RENDER_GIT_COMMIT: 'deadbeef' });
    expect(r.enabled).toBe(true);
    expect(r.buildEvent(new Error('x'))).toMatchObject({ environment: 'production', release: 'deadbeef', tags: { service: 'api' } });
  });
});

describe('reportProcessErrors', () => {
  it('reports a crash and still exits with code 1', async () => {
    const handlers: Record<string, (...a: unknown[]) => void> = {};
    const proc = { on: (e: string, fn: (...a: unknown[]) => void) => (handlers[e] = fn), exit: jest.fn() };
    const fetchImpl = jest.fn().mockResolvedValue({ ok: true });
    const r = new ErrorReporter({ dsn: DSN, service: 'api', fetchImpl: fetchImpl as never });
    reportProcessErrors(r, proc, () => undefined);
    handlers.uncaughtException!(new Error('crash'), 'unhandledRejection');
    await new Promise((res) => setTimeout(res, 10));
    expect(fetchImpl).toHaveBeenCalledTimes(1);
    expect(JSON.parse((fetchImpl.mock.calls[0][1].body as string).split('\n')[2]!).tags.kind).toBe('unhandledRejection');
    expect(proc.exit).toHaveBeenCalledWith(1);
  });

  it('leaves Node’s default crash handling alone when reporting is off', () => {
    const proc = { on: jest.fn(), exit: jest.fn() };
    reportProcessErrors(new ErrorReporter({ service: 'api' }), proc);
    expect(proc.on).not.toHaveBeenCalled();
  });
});
