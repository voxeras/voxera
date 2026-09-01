/**
 * AiProviderRegistry — resolves and manages AI provider instances.
 *
 * Resolution order:
 * 1. Explicitly requested provider name (if registered)
 * 2. Default provider configured at registry level
 * 3. MockAiProvider (always available, used in tests and dev)
 *
 * Providers that require credentials are registered only when those
 * credentials are available at boot time. The registry never stores
 * raw credentials — it only holds already-instantiated provider objects.
 */
import type { AiProvider, AiProviderName, AiCapabilities } from './types';
import { MockAiProvider } from './providers/mock.provider';

export class AiProviderRegistry {
  private providers = new Map<AiProviderName, AiProvider>();
  private defaultProviderName: AiProviderName = 'mock';

  constructor() {
    // Mock is always registered
    this.providers.set('mock', new MockAiProvider());
  }

  /** Register a provider instance. Call during application boot only. */
  public register(provider: AiProvider, setAsDefault = false): this {
    this.providers.set(provider.name, provider);
    if (setAsDefault) {
      this.defaultProviderName = provider.name;
    }
    return this;
  }

  /** Set the default provider by name (must already be registered). */
  public setDefault(name: AiProviderName): this {
    if (!this.providers.has(name)) {
      throw new Error(`AiProviderRegistry: provider '${name}' is not registered`);
    }
    this.defaultProviderName = name;
    return this;
  }

  /**
   * Resolve a provider.
   * @param name — optional override; falls back to default, then mock.
   */
  public resolve(name?: AiProviderName | string): AiProvider {
    if (name) {
      const found = this.providers.get(name as AiProviderName);
      if (found) return found;
    }
    return this.providers.get(this.defaultProviderName) ?? this.providers.get('mock')!;
  }

  public getCapabilities(name?: AiProviderName | string): AiCapabilities {
    return this.resolve(name).capabilities();
  }

  public listRegistered(): AiProviderName[] {
    return Array.from(this.providers.keys());
  }

  public getDefault(): AiProviderName {
    return this.defaultProviderName;
  }
}

/**
 * Process-wide singleton registry.
 * Boot code (apps/api/src/app.ts or similar) should call
 * `defaultRegistry.register(...)` once at startup.
 */
export const defaultRegistry = new AiProviderRegistry();
