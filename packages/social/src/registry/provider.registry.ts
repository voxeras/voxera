import type { SocialProvider, ProviderConfigs, ProviderInfo } from '../core/provider.types';
import type { SocialProviderAdapter } from '../core/provider.adapter';
import {
  SocialProviderNotSupportedError,
  SocialProviderNotConfiguredError,
} from '../core/errors';
import { MetaProviderAdapter } from '../providers/meta/meta.adapter';
import { LinkedInProviderAdapter } from '../providers/linkedin/linkedin.adapter';
import { XProviderAdapter } from '../providers/x/x.adapter';
import { YouTubeProviderAdapter } from '../providers/youtube/youtube.adapter';
import { TikTokProviderAdapter } from '../providers/tiktok/tiktok.adapter';
import { PinterestProviderAdapter } from '../providers/pinterest/pinterest.adapter';
import { ThreadsProviderAdapter } from '../providers/threads/threads.adapter';

export class ProviderRegistry {
  private readonly adapters = new Map<SocialProvider, SocialProviderAdapter>();

  constructor(configs: ProviderConfigs = {}) {
    this.register(new MetaProviderAdapter(configs.meta));
    this.register(new LinkedInProviderAdapter(configs.linkedin));
    this.register(new XProviderAdapter(configs.x));
    this.register(new YouTubeProviderAdapter(configs.youtube));
    this.register(new TikTokProviderAdapter(configs.tiktok));
    this.register(new PinterestProviderAdapter(configs.pinterest));
    this.register(new ThreadsProviderAdapter(configs.threads));
  }

  /**
   * Registers a provider adapter in the registry.
   */
  register(adapter: SocialProviderAdapter): void {
    this.adapters.set(adapter.provider, adapter);
  }

  /**
   * Retrieves an adapter for the requested provider.
   * Throws SocialProviderNotSupportedError if provider is unknown.
   */
  get(provider: SocialProvider | string): SocialProviderAdapter {
    const norm =
      provider === 'instagram' || provider === 'facebook'
        ? 'meta'
        : provider === 'twitter'
        ? 'x'
        : provider;
    const adapter = this.adapters.get(norm as SocialProvider);
    if (!adapter) {
      throw new SocialProviderNotSupportedError(`Social provider '${provider}' is not supported`);
    }
    return adapter;
  }

  /**
   * Retrieves an adapter and asserts that it has valid credentials configured.
   */
  getOrThrowIfUnconfigured(provider: SocialProvider | string): SocialProviderAdapter {
    const adapter = this.get(provider);
    if (!adapter.isConfigured()) {
      throw new SocialProviderNotConfiguredError(
        `Social provider '${provider}' is not configured in this environment`
      );
    }
    return adapter;
  }

  /**
   * Checks if a provider key is supported.
   */
  isSupported(provider: string): provider is SocialProvider {
    const norm =
      provider === 'instagram' || provider === 'facebook'
        ? 'meta'
        : provider === 'twitter'
        ? 'x'
        : provider;
    return this.adapters.has(norm as SocialProvider);
  }

  /**
   * Returns all registered adapters.
   */
  getAll(): SocialProviderAdapter[] {
    return Array.from(this.adapters.values());
  }

  /**
   * Returns metadata for all registered providers, indicating whether each is currently configured.
   */
  getProvidersInfo(): (ProviderInfo & { isConfigured: boolean })[] {
    return this.getAll().map((adapter) => ({
      ...adapter.getInfo(),
      isConfigured: adapter.isConfigured(),
    }));
  }
}

export const providerRegistry = new ProviderRegistry();

