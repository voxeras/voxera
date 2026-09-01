import type { AiUsage } from './types';

export class TokenTracker {
  private static readonly RATES: Record<string, { promptPer1k: number; completionPer1k: number }> = {
    'gpt-4o': { promptPer1k: 0.005, completionPer1k: 0.015 },
    'claude-3-5-sonnet': { promptPer1k: 0.003, completionPer1k: 0.015 },
    'gemini-1.5-pro': { promptPer1k: 0.0035, completionPer1k: 0.0105 },
    default: { promptPer1k: 0.002, completionPer1k: 0.006 },
  };

  public static calculateCost(model: string, promptTokens: number, completionTokens: number): number {
    const rate = this.RATES[model] || this.RATES.default;
    const promptCost = (promptTokens / 1000) * rate.promptPer1k;
    const completionCost = (completionTokens / 1000) * rate.completionPer1k;
    return Number((promptCost + completionCost).toFixed(6));
  }

  public static createUsage(model: string, promptTokens: number, completionTokens: number): AiUsage {
    return {
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
      estimatedCostUsd: this.calculateCost(model, promptTokens, completionTokens),
    };
  }
}
