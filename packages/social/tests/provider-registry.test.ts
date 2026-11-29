import { ProviderRegistry } from '../src/registry/provider.registry';
import {
  SocialProviderNotSupportedError,
  SocialProviderNotConfiguredError,
} from '../src/core/errors';

describe('ProviderRegistry (Phase 4 Suite)', () => {
  it('should initialize with all supported providers', () => {
    const registry = new ProviderRegistry();
    const providers = registry.getAll();
    expect(providers.length).toBeGreaterThanOrEqual(7);

    const providerNames = providers.map((p) => p.provider);
    expect(providerNames).toContain('meta');
    expect(providerNames).toContain('facebook');
    expect(providerNames).toContain('instagram');
    expect(providerNames).toContain('linkedin');
    expect(providerNames).toContain('x');
    expect(providerNames).toContain('youtube');
    expect(providerNames).toContain('tiktok');
    expect(providerNames).toContain('pinterest');
    expect(providerNames).toContain('threads');
  });

  it('should retrieve registered provider adapter', () => {
    const registry = new ProviderRegistry();
    const meta = registry.get('meta');
    expect(meta.provider).toBe('meta');
    expect(meta.displayName).toContain('Meta');
  });

  it('should throw SocialProviderNotSupportedError for unknown provider', () => {
    const registry = new ProviderRegistry();
    expect(() => registry.get('unknown_social')).toThrow(SocialProviderNotSupportedError);
  });

  it('should throw SocialProviderNotConfiguredError when getting unconfigured adapter with getOrThrowIfUnconfigured', () => {
    const registry = new ProviderRegistry(); // No config supplied
    expect(() => registry.getOrThrowIfUnconfigured('meta')).toThrow(
      SocialProviderNotConfiguredError
    );
  });

  it('should return configured adapter when config is present', () => {
    const registry = new ProviderRegistry({
      meta: {
        clientId: 'fb-client-id',
        clientSecret: 'fb-secret',
        redirectUri: 'http://localhost/callback',
      },
    });

    const meta = registry.getOrThrowIfUnconfigured('meta');
    expect(meta.isConfigured()).toBe(true);
  });

  it('should return metadata list for all providers with configuration status', () => {
    const registry = new ProviderRegistry({
      x: {
        clientId: 'x-id',
        clientSecret: 'x-secret',
        redirectUri: 'http://localhost/callback',
      },
    });

    const infoList = registry.getProvidersInfo();
    expect(infoList.length).toBeGreaterThanOrEqual(7);

    const xInfo = infoList.find((i) => i.provider === 'x');
    expect(xInfo?.isConfigured).toBe(true);

    const metaInfo = infoList.find((i) => i.provider === 'meta');
    expect(metaInfo?.isConfigured).toBe(false);
  });
});
