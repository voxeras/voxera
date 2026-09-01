import type { AiPricingEntry, AiProviderName, AiUsage } from './types';

/**
 * Centralised pricing lookup for AI providers/models.
 * Prices are in USD per 1,000 tokens.
 * Add or override entries as providers update their pricing.
 */
export class AiPricingRegistry {
  private static readonly ENTRIES: AiPricingEntry[] = [
    // OpenAI
    { provider: 'openai', model: 'gpt-4o',             inputPer1kTokens: 0.005,  outputPer1kTokens: 0.015 },
    { provider: 'openai', model: 'gpt-4o-mini',         inputPer1kTokens: 0.00015, outputPer1kTokens: 0.0006 },
    { provider: 'openai', model: 'gpt-4-turbo',          inputPer1kTokens: 0.010,  outputPer1kTokens: 0.030 },
    { provider: 'openai', model: 'gpt-3.5-turbo',        inputPer1kTokens: 0.0005, outputPer1kTokens: 0.0015 },
    // Anthropic
    { provider: 'anthropic', model: 'claude-3-5-sonnet-20241022', inputPer1kTokens: 0.003, outputPer1kTokens: 0.015 },
    { provider: 'anthropic', model: 'claude-3-haiku-20240307',    inputPer1kTokens: 0.00025, outputPer1kTokens: 0.00125 },
    { provider: 'anthropic', model: 'claude-3-opus-20240229',     inputPer1kTokens: 0.015, outputPer1kTokens: 0.075 },
    // Google
    { provider: 'google', model: 'gemini-1.5-pro',    inputPer1kTokens: 0.0035, outputPer1kTokens: 0.0105 },
    { provider: 'google', model: 'gemini-1.5-flash',  inputPer1kTokens: 0.000075, outputPer1kTokens: 0.0003 },
    // Mock (no cost)
    { provider: 'mock', model: 'mock-gpt-4o',     inputPer1kTokens: 0, outputPer1kTokens: 0 },
    { provider: 'mock', model: 'mock-classifier', inputPer1kTokens: 0, outputPer1kTokens: 0 },
    { provider: 'mock', model: 'mock-tagger',     inputPer1kTokens: 0, outputPer1kTokens: 0 },
  ];

  /** Fallback defaults when model is unknown */
  private static readonly PROVIDER_DEFAULTS: Record<AiProviderName, { inputPer1kTokens: number; outputPer1kTokens: number }> = {
    openai:    { inputPer1kTokens: 0.005, outputPer1kTokens: 0.015 },
    anthropic: { inputPer1kTokens: 0.003, outputPer1kTokens: 0.015 },
    google:    { inputPer1kTokens: 0.0035, outputPer1kTokens: 0.0105 },
    mock:      { inputPer1kTokens: 0,     outputPer1kTokens: 0 },
  };

  public static calculateCost(
    provider: AiProviderName,
    model: string,
    inputTokens: number,
    outputTokens: number
  ): number {
    const entry = this.ENTRIES.find(e => e.provider === provider && e.model === model);
    const rates = entry ?? this.PROVIDER_DEFAULTS[provider] ?? { inputPer1kTokens: 0.002, outputPer1kTokens: 0.006 };
    const cost = (inputTokens / 1000) * rates.inputPer1kTokens + (outputTokens / 1000) * rates.outputPer1kTokens;
    return Number(cost.toFixed(8));
  }

  public static createUsage(
    provider: AiProviderName,
    model: string,
    promptTokens: number,
    completionTokens: number
  ): AiUsage {
    return {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      estimatedCostUsd: this.calculateCost(provider, model, promptTokens, completionTokens),
    };
  }
}
