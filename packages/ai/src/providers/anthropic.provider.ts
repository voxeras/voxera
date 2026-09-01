/**
 * Anthropic Claude Provider — uses the Anthropic Messages API via fetch.
 * Gracefully unavailable when API key is missing.
 * No credentials are exposed in responses, logs, or error messages.
 */
import type {
  AiProvider,
  AiProviderName,
  AiCapabilities,
  AiCompletionOptions,
  AiResult,
  SentimentClassificationResult,
  HashtagSuggestionResult,
} from '../types';
import { AiPricingRegistry } from '../pricing-registry';

export class AnthropicProvider implements AiProvider {
  public readonly name: AiProviderName = 'anthropic';
  private readonly apiKey: string;
  private readonly defaultModel: string;

  constructor(apiKey: string, defaultModel = 'claude-3-5-sonnet-20241022') {
    this.apiKey = apiKey;
    this.defaultModel = defaultModel;
  }

  public capabilities(): AiCapabilities {
    return {
      generateText: true,
      rewriteText: true,
      summarize: true,
      classifySentiment: true,
      generateHashtags: true,
      analyzeContent: true,
    };
  }

  private async callApi(
    systemPrompt: string,
    userPrompt: string,
    options?: AiCompletionOptions
  ): Promise<{ text: string; promptTokens: number; completionTokens: number; model: string }> {
    const model = options?.model ?? this.defaultModel;
    const maxTokens = options?.maxTokens ?? 1024;

    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': this.apiKey,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });

    if (!response.ok) {
      if (response.status === 401 || response.status === 403) {
        throw new Error('AI_PROVIDER_UNAVAILABLE: Authentication failed');
      }
      if (response.status === 429) {
        throw new Error('AI_PROVIDER_RATE_LIMITED');
      }
      const errText = await response.text().catch(() => '');
      throw new Error(`AI_PROVIDER_ERROR: ${response.status} ${errText.slice(0, 200)}`);
    }

    const data = await response.json() as {
      content: Array<{ type: string; text: string }>;
      usage: { input_tokens: number; output_tokens: number };
      model: string;
    };

    const text = data.content.find(c => c.type === 'text')?.text ?? '';
    return {
      text,
      promptTokens: data.usage?.input_tokens ?? 0,
      completionTokens: data.usage?.output_tokens ?? 0,
      model: data.model ?? model,
    };
  }

  public async generateText(prompt: string, options?: AiCompletionOptions): Promise<AiResult<string>> {
    const system = 'You are a professional social media content strategist. Create engaging, platform-optimized content.';
    const result = await this.callApi(system, prompt, options);
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('anthropic', result.model, result.promptTokens, result.completionTokens),
      provider: 'anthropic',
      model: result.model,
    };
  }

  public async rewrite(text: string, tone: string, options?: AiCompletionOptions): Promise<AiResult<string>> {
    const system = `You are a social media copywriter. Rewrite the given text in a ${tone} tone. Return only the rewritten text.`;
    const result = await this.callApi(system, text, options);
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('anthropic', result.model, result.promptTokens, result.completionTokens),
      provider: 'anthropic',
      model: result.model,
    };
  }

  public async summarize(text: string, options?: AiCompletionOptions): Promise<AiResult<string>> {
    const system = 'Summarize the following content concisely. Return only the summary.';
    const result = await this.callApi(system, text, { ...options, maxTokens: 300 });
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('anthropic', result.model, result.promptTokens, result.completionTokens),
      provider: 'anthropic',
      model: result.model,
    };
  }

  public async classifySentiment(text: string): Promise<AiResult<SentimentClassificationResult>> {
    const system = `Classify the sentiment. Return ONLY valid JSON: {"sentiment":"positive|neutral|negative|mixed","score":<-1.0 to 1.0>,"confidence":<0.0 to 1.0>,"keyThemes":["theme1"]}`;
    const result = await this.callApi(system, text, { model: 'claude-3-haiku-20240307', maxTokens: 150 });
    let parsed: SentimentClassificationResult = { sentiment: 'neutral', score: 0, confidence: 0.5, keyThemes: [] };
    try { parsed = JSON.parse(result.text) as SentimentClassificationResult; } catch { /* keep defaults */ }
    return {
      content: parsed,
      usage: AiPricingRegistry.createUsage('anthropic', result.model, result.promptTokens, result.completionTokens),
      provider: 'anthropic',
      model: result.model,
    };
  }

  public async generateHashtags(text: string, count = 5): Promise<AiResult<HashtagSuggestionResult>> {
    const system = `Generate exactly ${count} relevant hashtags. Return ONLY JSON: {"hashtags":["#tag"],"trendingScore":<0-100>}`;
    const result = await this.callApi(system, text, { model: 'claude-3-haiku-20240307', maxTokens: 150 });
    let parsed: HashtagSuggestionResult = { hashtags: [], trendingScore: 50 };
    try { parsed = JSON.parse(result.text) as HashtagSuggestionResult; } catch { /* keep defaults */ }
    return {
      content: parsed,
      usage: AiPricingRegistry.createUsage('anthropic', result.model, result.promptTokens, result.completionTokens),
      provider: 'anthropic',
      model: result.model,
    };
  }
}
