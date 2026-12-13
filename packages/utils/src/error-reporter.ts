/**
 * Error tracking without an SDK. Sends events to any service that accepts Sentry's
 * envelope format (Sentry, GlitchTip, Better Stack errors…) when a DSN is set, and does
 * nothing otherwise. Works in Node and the browser (only uses fetch), so the web app,
 * API, worker and consoles share it.
 *
 * Deliberately small: no breadcrumbs, tracing or source maps. Swap in the official SDK
 * if those are needed; the call sites (`capture`) stay the same.
 */

export interface ErrorReporterOptions {
  /** e.g. https://<key>@o123.ingest.sentry.io/456. Empty or missing = reporting off. */
  dsn?: string | null;
  /** Service name, sent as the `service` tag (api, worker, web, admin-api, ops-api). */
  service: string;
  environment?: string;
  release?: string;
  /** Most events sent per minute; the rest are dropped (protects the quota during an outage). */
  maxPerMinute?: number;
  /** The same error (type + message + top frame) is sent at most once in this many ms. */
  dedupeMs?: number;
  fetchImpl?: typeof fetch;
  /** Scrubs secrets from extra data before it leaves the process. */
  redact?: <T>(value: T) => T;
  now?: () => number;
}

export interface CaptureContext {
  tags?: Record<string, string | number | boolean | null | undefined>;
  extra?: Record<string, unknown>;
  user?: { id?: string; organizationId?: string };
  request?: { method?: string; url?: string };
  level?: 'fatal' | 'error' | 'warning';
}

export interface ParsedDsn {
  key: string;
  envelopeUrl: string;
}

/** Splits a DSN into the public key and the envelope endpoint. Returns null if it isn't one. */
export function parseDsn(dsn?: string | null): ParsedDsn | null {
  if (!dsn) return null;
  try {
    const u = new URL(dsn);
    const projectId = u.pathname.split('/').filter(Boolean).pop();
    if (!u.username || !projectId || !/^\d+$/.test(projectId)) return null;
    const prefix = u.pathname.split('/').filter(Boolean).slice(0, -1).join('/');
    const base = `${u.protocol}//${u.host}${prefix ? `/${prefix}` : ''}`;
    return { key: u.username, envelopeUrl: `${base}/api/${projectId}/envelope/` };
  } catch {
    return null;
  }
}

interface Frame {
  function?: string;
  filename?: string;
  lineno?: number;
  colno?: number;
  in_app?: boolean;
}

/** Parses V8 ("at fn (file:1:2)") and Firefox/Safari ("fn@file:1:2") stack lines; oldest frame first, as Sentry expects. */
export function parseStack(stack?: string): Frame[] {
  if (!stack) return [];
  const frames: Frame[] = [];
  for (const raw of stack.split('\n')) {
    const line = raw.trim();
    let m = /^at (?:(.+?) \()?(.+?):(\d+):(\d+)\)?$/.exec(line);
    if (!m) m = /^(.*?)@(.+?):(\d+):(\d+)$/.exec(line);
    if (!m) continue;
    const filename = m[2]!.replace(/\/(Users|home)\/[A-Za-z0-9_.-]+\//g, '/app/');
    frames.push({
      function: m[1] || '<anonymous>',
      filename,
      lineno: Number(m[3]),
      colno: Number(m[4]),
      in_app: !filename.includes('node_modules') && !filename.startsWith('node:'),
    });
    if (frames.length >= 50) break;
  }
  return frames.reverse();
}

function toError(value: unknown): Error {
  if (value instanceof Error) return value;
  if (typeof value === 'string') return new Error(value);
  try {
    return new Error(JSON.stringify(value));
  } catch {
    return new Error(String(value));
  }
}

function randomId(): string {
  const bytes = new Uint8Array(16);
  const c = (globalThis as { crypto?: { getRandomValues?: (a: Uint8Array) => Uint8Array } }).crypto;
  if (c?.getRandomValues) c.getRandomValues(bytes);
  else for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export class ErrorReporter {
  private readonly dsn: ParsedDsn | null;
  private readonly recent = new Map<string, number>();
  private windowStart = 0;
  private sentInWindow = 0;

  constructor(private readonly options: ErrorReporterOptions) {
    this.dsn = parseDsn(options.dsn);
  }

  get enabled(): boolean {
    return this.dsn !== null;
  }

  /** Builds the event payload; exported for tests. */
  buildEvent(error: unknown, context: CaptureContext = {}) {
    const err = toError(error);
    const redact = this.options.redact || (<T>(v: T) => v);
    const tags: Record<string, string> = { service: this.options.service };
    for (const [k, v] of Object.entries(context.tags || {})) if (v !== undefined && v !== null) tags[k] = String(v);
    return {
      event_id: randomId(),
      timestamp: (this.options.now?.() ?? Date.now()) / 1000,
      platform: 'javascript',
      level: context.level || 'error',
      environment: this.options.environment || 'development',
      release: this.options.release || undefined,
      server_name: this.options.service,
      tags,
      user: context.user ? { id: context.user.id, organization_id: context.user.organizationId } : undefined,
      request: context.request,
      extra: context.extra ? redact(context.extra) : undefined,
      exception: {
        values: [{ type: err.name || 'Error', value: err.message.slice(0, 2000), stacktrace: { frames: parseStack(err.stack) } }],
      },
    };
  }

  private fingerprint(event: ReturnType<ErrorReporter['buildEvent']>): string {
    const ex = event.exception.values[0]!;
    const top = ex.stacktrace.frames[ex.stacktrace.frames.length - 1];
    return `${ex.type}|${ex.value}|${top?.filename}:${top?.lineno}`;
  }

  private allow(event: ReturnType<ErrorReporter['buildEvent']>): boolean {
    const now = this.options.now?.() ?? Date.now();
    const dedupeMs = this.options.dedupeMs ?? 60_000;
    const key = this.fingerprint(event);
    const last = this.recent.get(key);
    if (last !== undefined && now - last < dedupeMs) return false;
    if (now - this.windowStart >= 60_000) {
      this.windowStart = now;
      this.sentInWindow = 0;
    }
    if (this.sentInWindow >= (this.options.maxPerMinute ?? 30)) return false;
    this.sentInWindow += 1;
    this.recent.set(key, now);
    if (this.recent.size > 500) {
      for (const [k, t] of this.recent) if (now - t >= dedupeMs) this.recent.delete(k);
    }
    return true;
  }

  /**
   * Report an error. Never throws and never blocks the caller for long; resolves to
   * whether the event was sent.
   */
  async capture(error: unknown, context: CaptureContext = {}): Promise<boolean> {
    if (!this.dsn) return false;
    try {
      const event = this.buildEvent(error, context);
      if (!this.allow(event)) return false;
      const body = [
        JSON.stringify({ event_id: event.event_id, sent_at: new Date().toISOString() }),
        JSON.stringify({ type: 'event' }),
        JSON.stringify(event),
      ].join('\n');
      const res = await (this.options.fetchImpl || fetch)(this.dsn.envelopeUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-sentry-envelope',
          'X-Sentry-Auth': `Sentry sentry_version=7, sentry_key=${this.dsn.key}, sentry_client=voxera-reporter/1.0`,
        },
        body,
        keepalive: true,
        signal: AbortSignal.timeout(5000),
      });
      return res.ok;
    } catch {
      return false;
    }
  }
}

/** Reads the usual environment variables. `service` names the process. */
export function errorReporterFromEnv(service: string, env: Record<string, string | undefined>, extra: Partial<ErrorReporterOptions> = {}): ErrorReporter {
  return new ErrorReporter({
    dsn: env.SENTRY_DSN,
    service,
    environment: env.SENTRY_ENVIRONMENT || env.NODE_ENV,
    release: env.SENTRY_RELEASE || env.RENDER_GIT_COMMIT || env.VERCEL_GIT_COMMIT_SHA,
    ...extra,
  });
}

/**
 * Reports a crash (an uncaught exception, or an unhandled promise rejection, which Node
 * turns into one) and then exits with code 1 as Node would have, giving the report up to
 * `flushMs` to send. Pass `process`; it's a parameter so this file has no Node imports and
 * stays browser-safe.
 */
export function reportProcessErrors(
  reporter: ErrorReporter,
  proc: { on: (event: string, fn: (...args: any[]) => void) => unknown; exit: (code: number) => never | void },
  log: (err: unknown) => void = (err) => console.error(err),
  flushMs = 2000
) {
  if (!reporter.enabled) return;
  proc.on('uncaughtException', (err: unknown, origin?: string) => {
    log(err);
    const done = () => proc.exit(1);
    const timer = setTimeout(done, flushMs);
    void reporter.capture(err, { level: 'fatal', tags: { kind: origin || 'uncaughtException' } }).finally(() => {
      clearTimeout(timer);
      done();
    });
  });
}
