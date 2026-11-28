export interface PendingConnection {
  sessionId: string;
  provider: string;
}

type Listener = (connection: PendingConnection) => void;
const listeners = new Set<Listener>();
let pending: PendingConnection | null = null;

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
