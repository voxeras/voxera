/**
 * Drafts saved on the phone when the server can't be reached, sent when it can. Only drafts:
 * scheduling or publishing always needs a connection, so nothing goes out later than intended.
 */
export interface OfflineDraft {
  localId: string;
  text: string;
  accountIds: string[];
  mediaIds: string[];
  providerOptions: Record<string, Record<string, unknown>>;
  createdAt: string;
  updatedAt: string;
  /** Set when the server refused it (not when it was unreachable). Kept so nothing is lost. */
  error: string | null;
}

export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
}

const QUEUE_KEY = 'voxera.offlineDrafts';
const WORKING_KEY = 'voxera.composeWorking';
const MAX_DRAFTS = 50;

export function isOfflineError(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /offline|Network request failed|can't be reached|timed out|ECONNREFUSED|ENOTFOUND/i.test(message);
}

export function createOfflineDrafts(store: KeyValueStore, now: () => Date = () => new Date()) {
  const read = async (): Promise<OfflineDraft[]> => {
    try {
      const raw = await store.getItem(QUEUE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };
  const write = (drafts: OfflineDraft[]) => store.setItem(QUEUE_KEY, JSON.stringify(drafts.slice(-MAX_DRAFTS)));

  return {
    list: read,

    async add(draft: Omit<OfflineDraft, 'localId' | 'createdAt' | 'updatedAt' | 'error'>) {
      const at = now().toISOString();
      const item: OfflineDraft = { ...draft, localId: `local-${now().getTime()}-${Math.random().toString(36).slice(2, 8)}`, createdAt: at, updatedAt: at, error: null };
      const drafts = await read();
      if (drafts.length >= MAX_DRAFTS) throw new Error(`This phone already holds ${MAX_DRAFTS} unsent drafts. Connect to send them first.`);
      await write([...drafts, item]);
      return item;
    },

    async remove(localId: string) {
      await write((await read()).filter((d) => d.localId !== localId));
    },

    /**
     * Sends waiting drafts oldest first. Stops at the first connection failure (still offline),
     * keeps drafts the server refused with the reason, and removes the ones that were saved.
     */
    async sync(send: (draft: OfflineDraft) => Promise<void>) {
      const drafts = await read();
      const remaining: OfflineDraft[] = [];
      let sent = 0;
      let offline = false;
      for (const draft of drafts) {
        if (offline || draft.error) {
          remaining.push(draft);
          continue;
        }
        try {
          await send(draft);
          sent++;
        } catch (err) {
          if (isOfflineError(err)) {
            offline = true;
            remaining.push(draft);
          } else {
            remaining.push({ ...draft, error: err instanceof Error ? err.message : String(err), updatedAt: now().toISOString() });
          }
        }
      }
      // Re-read so a draft added while syncing isn't overwritten.
      const latest = await read();
      const known = new Set(drafts.map((d) => d.localId));
      await write([...remaining, ...latest.filter((d) => !known.has(d.localId))]);
      return { sent, waiting: remaining.filter((d) => !d.error).length, failed: remaining.filter((d) => d.error).length, offline };
    },

    /** The post being written, so closing the app or losing signal doesn't lose it. */
    async saveWorking(state: { text: string; accountIds: string[]; mediaIds: string[] }) {
      await store.setItem(WORKING_KEY, JSON.stringify({ ...state, savedAt: now().toISOString() }));
    },

    async loadWorking(): Promise<{ text: string; accountIds: string[]; mediaIds: string[] } | null> {
      try {
        const raw = await store.getItem(WORKING_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return parsed && typeof parsed.text === 'string' ? parsed : null;
      } catch {
        return null;
      }
    },

    async clearWorking() {
      await store.setItem(WORKING_KEY, '');
    },
  };
}
