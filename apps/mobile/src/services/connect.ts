export interface PendingConnection {
  sessionId: string;
  provider: string;
}

type Listener = (connection: PendingConnection) => void;
const listeners = new Set<Listener>();
let pending: PendingConnection | null = null;

export interface PendingAuth {
  access: string;
  refresh: string;
}

export function parseAuthUrl(url: string): PendingAuth | null {
  if (!url.startsWith('voxera://auth')) return null;
  const access = url.match(/[?&]access=([^&#]+)/);
  const refresh = url.match(/[?&]refresh=([^&#]+)/);
  if (!access?.[1]) return null;
  return {
    access: decodeURIComponent(access[1]),
    refresh: refresh?.[1] ? decodeURIComponent(refresh[1]) : '',
  };
}

export function parseConnectUrl(url: string): PendingConnection | null {
  const session = url.match(/connectionSessionId=([^&#]+)/);
  if (!session) return null;
  const provider = url.match(/provider=([^&#]+)/);
  return {
    sessionId: decodeURIComponent(session[1]),
    provider: provider ? decodeURIComponent(provider[1]) : '',
  };
}

export function publishConnection(connection: PendingConnection): void {
  pending = connection;
  listeners.forEach((listener) => listener(connection));
}

export function subscribeConnection(listener: Listener): () => void {
  listeners.add(listener);
  if (pending) listener(pending);
  return () => listeners.delete(listener);
}

export function takeConnection(): PendingConnection | null {
  const current = pending;
  pending = null;
  return current;
}
