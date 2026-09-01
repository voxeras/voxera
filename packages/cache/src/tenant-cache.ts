import { CacheProvider, CacheOptions } from './types';
import { CacheKeyFactory, KeyContext } from './key-factory';

export class MemoryCacheProvider implements CacheProvider {
  private store = new Map<string, { value: any; expiresAt?: number }>();

  public async get<T>(key: string): Promise<T | null> {
    const item = this.store.get(key);
    if (!item) return null;

    if (item.expiresAt && Date.now() > item.expiresAt) {
      this.store.delete(key);
      return null;
    }

    return item.value as T;
  }

  public async set<T>(key: string, value: T, options?: CacheOptions): Promise<void> {
    const expiresAt = options?.ttlSeconds ? Date.now() + options.ttlSeconds * 1000 : undefined;
    this.store.set(key, { value, expiresAt });
  }

  public async delete(key: string): Promise<void> {
    this.store.delete(key);
  }

  public async deletePattern(pattern: string): Promise<void> {
    const regex = new RegExp(`^${pattern.replace(/\*/g, '.*')}$`);
    for (const key of this.store.keys()) {
      if (regex.test(key)) {
        this.store.delete(key);
      }
    }
  }

  public clear(): void {
    this.store.clear();
  }
}

export class TenantCache {
  private inFlight = new Map<string, Promise<any>>();

  constructor(private readonly provider: CacheProvider = new MemoryCacheProvider()) {}

  /**
   * Gets or computes a cached value with Cache Stampede protection (single-flight).
   */
  public async getOrSet<T>(
    context: KeyContext,
    entity: string,
    identifier: string,
    factory: () => Promise<T>,
    options?: CacheOptions
  ): Promise<T> {
    const key = CacheKeyFactory.create(context, entity, identifier);

    // 1. Try cache read
    const cached = await this.provider.get<T>(key);
    if (cached !== null && cached !== undefined) {
      return cached;
    }

    // 2. Single-flight mutex for stampede protection
    if (this.inFlight.has(key)) {
      return this.inFlight.get(key)!;
    }

    const promise = (async () => {
      try {
        const result = await factory();
        await this.provider.set(key, result, options);
        return result;
      } finally {
        this.inFlight.delete(key);
      }
    })();

    this.inFlight.set(key, promise);
    return promise;
  }

  public async invalidate(context: KeyContext, entity?: string): Promise<void> {
    const pattern = CacheKeyFactory.pattern(context, entity);
    await this.provider.deletePattern(pattern);
  }
}

export const defaultTenantCache = new TenantCache();
