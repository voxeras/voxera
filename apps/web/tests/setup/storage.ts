/**
 * The web stores persist to localStorage. Jest runs in Node, which has none, so
 * zustand logged "storage unavailable" warnings, sometimes after a test had
 * finished, which can fail the run. An in-memory localStorage keeps tests quiet
 * and lets persistence run as it does in the browser.
 */
class MemoryStorage {
  private data = new Map<string, string>();
  get length() {
    return this.data.size;
  }
  clear() {
    this.data.clear();
  }
  getItem(key: string) {
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string) {
    this.data.delete(key);
  }
  setItem(key: string, value: string) {
    this.data.set(key, String(value));
  }
}

const g = globalThis as { localStorage?: unknown; sessionStorage?: unknown };
if (!g.localStorage) g.localStorage = new MemoryStorage();
if (!g.sessionStorage) g.sessionStorage = new MemoryStorage();
