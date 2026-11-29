import { getApiBase } from './api';

/**
 * Mobile SSO without tokens in links. We ask the API to start a sign-in, keep the one-time
 * secret here, and only ever accept a voxera://auth?handoff=<id> that matches the sign-in we
 * started. Any other app or web page can open voxera:// links, but it can't know our secret.
 */
let pending: { handoffId: string; secret: string; startedAt: number } | null = null;
const PENDING_TTL_MS = 10 * 60_000;

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(`${getApiBase()}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error?.message || 'SSO sign-in failed. Please try again.');
  return json.data as T;
}

/** Step 1: returns the URL to open in the browser. */
export async function startSsoSignIn(organizationSlug: string): Promise<string> {
  const data = await post<{ loginUrl: string; handoffId: string; secret: string }>('/api/v1/enterprise/sso/mobile/start', { organizationSlug });
  if (!data.loginUrl) throw new Error('SSO isn’t set up for this organization.');
  pending = { handoffId: data.handoffId, secret: data.secret, startedAt: Date.now() };
  return data.loginUrl;
}

export type HandoffLink = { handoff: string } | { error: string };

/** Reads voxera://auth?handoff=… or voxera://auth?error=…. Nothing else is accepted. */
export function parseHandoffUrl(url: string): HandoffLink | null {
  if (!url.startsWith('voxera://auth')) return null;
  const read = (name: string) => {
    const m = url.match(new RegExp(`[?&]${name}=([^&#]+)`));
    if (!m?.[1]) return null;
    try {
      return decodeURIComponent(m[1]);
    } catch {
      return null;
    }
  };
  const handoff = read('handoff');
  if (handoff && /^[A-Za-z0-9_-]{20,64}$/.test(handoff)) return { handoff };
  const error = read('error');
  if (error) return { error: error.slice(0, 200) };
  return null;
}

/**
 * Step 3: trade our handoff for tokens. Returns null when the link isn't for a sign-in this
 * app started (so it's ignored), and throws when the server refuses it.
 */
export async function exchangeSsoHandoff(handoffId: string, now = Date.now()): Promise<{ accessToken: string; refreshToken: string } | null> {
  if (!pending || pending.handoffId !== handoffId || now - pending.startedAt > PENDING_TTL_MS) return null;
  const { secret } = pending;
  pending = null;
  return post<{ accessToken: string; refreshToken: string }>('/api/v1/enterprise/sso/mobile/exchange', { handoffId, secret });
}

/** Test hook. */
export function _setPendingForTests(value: typeof pending) {
  pending = value;
}
