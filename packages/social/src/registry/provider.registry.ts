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
import { BlueskyProviderAdapter } from '../providers/bluesky/bluesky.adapter';
import { RedditProviderAdapter } from '../providers/reddit/reddit.adapter';
import { GoogleBusinessProviderAdapter } from '../providers/google-business/google-business.adapter';
import { MastodonProviderAdapter } from '../providers/mastodon/mastodon.adapter';
import { WhatsAppProviderAdapter } from '../providers/whatsapp/whatsapp.adapter';
import { TelegramProviderAdapter } from '../providers/telegram/telegram.adapter';

export class ProviderRegistry {
  private readonly adapters = new Map<SocialProvider, SocialProviderAdapter>();

  constructor(configs: ProviderConfigs = {}) {
    const metaConfig = configs.meta || {};
    const fbConfig = { ...metaConfig, ...(configs.facebook || {}) };
    const igConfig = { ...metaConfig, ...(configs.instagram || {}) };

    this.register(new MetaProviderAdapter(metaConfig, 'meta', 'Meta (Facebook & Instagram)'));
    this.register(new MetaProviderAdapter(fbConfig, 'facebook', 'Facebook'));
    this.register(new MetaProviderAdapter(igConfig, 'instagram', 'Instagram'));
    this.register(new LinkedInProviderAdapter(configs.linkedin));
    this.register(new XProviderAdapter(configs.x));
    this.register(new YouTubeProviderAdapter(configs.youtube));
    this.register(new TikTokProviderAdapter(configs.tiktok));
    this.register(new PinterestProviderAdapter(configs.pinterest));
    this.register(new ThreadsProviderAdapter(configs.threads));
    this.register(new BlueskyProviderAdapter(configs.bluesky));
    this.register(new RedditProviderAdapter(configs.reddit));
    this.register(new GoogleBusinessProviderAdapter(configs.google_business));
    this.register(new MastodonProviderAdapter(configs.mastodon));
    this.register(new WhatsAppProviderAdapter(configs.whatsapp));
    this.register(new TelegramProviderAdapter());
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
    const p = (provider || '').toLowerCase() as SocialProvider;
    if (this.adapters.has(p)) {
      return this.adapters.get(p)!;
    }
    const norm =
      p === 'instagram' || p === 'facebook'
        ? 'meta'
        : p === 'twitter'
        ? 'x'
        : p;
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
    const p = (provider || '').toLowerCase() as SocialProvider;
    if (this.adapters.has(p)) return true;
    const norm =
      p === 'instagram' || p === 'facebook'
        ? 'meta'
        : p === 'twitter'
        ? 'x'
        : p;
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

