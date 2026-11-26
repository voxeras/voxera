import { defaultRegistry, MockAiProvider, type AiProviderName } from '@voxera/ai';

/**
 * Registers a deterministic offline provider under a real provider name.
 *
 * Production refuses to serve AI from the `mock` provider (it would show fake text to
 * customers), so tests that exercise AiService need a provider that looks configured.
 */
export function registerFakeAiProvider(name: AiProviderName = 'openai'): void {
  const fake = new MockAiProvider();
  Object.defineProperty(fake, 'name', { value: name });
  defaultRegistry.register(fake, true);
}
