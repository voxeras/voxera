/**
 * Google AI (Gemini) Provider — uses the Google AI REST API via fetch.
 * Gracefully unavailable when API key is missing.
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

export class GoogleAiProvider implements AiProvider {
  public readonly name: AiProviderName = 'google';
  private readonly apiKey: string;
  private readonly defaultModel: string;

  constructor(apiKey: string, defaultModel = 'gemini-1.5-pro') {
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
    systemInstruction: string,
    userPrompt: string,
    options?: AiCompletionOptions
  ): Promise<{ text: string; promptTokens: number; completionTokens: number; model: string }> {
    const model = options?.model ?? this.defaultModel;
    const maxOutputTokens = options?.maxTokens ?? 1024;
    const temperature = options?.temperature ?? 0.7;

    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${this.apiKey}`;

    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemInstruction }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { maxOutputTokens, temperature },
      }),
    });

    if (!response.ok) {
      if (response.status === 400 || response.status === 403) {
        throw new Error('AI_PROVIDER_UNAVAILABLE: Authentication failed');
      }
      if (response.status === 429) {
        throw new Error('AI_PROVIDER_RATE_LIMITED');
      }
      const errText = await response.text().catch(() => '');
      throw new Error(`AI_PROVIDER_ERROR: ${response.status} ${errText.slice(0, 200)}`);
    }

    const data = await response.json() as {
      candidates: Array<{ content: { parts: Array<{ text: string }> } }>;
      usageMetadata?: { promptTokenCount: number; candidatesTokenCount: number };
    };

    const text = data.candidates[0]?.content?.parts[0]?.text ?? '';
    return {
      text,
      promptTokens: data.usageMetadata?.promptTokenCount ?? 0,
      completionTokens: data.usageMetadata?.candidatesTokenCount ?? 0,
      model,
    };
  }

  public async generateText(prompt: string, options?: AiCompletionOptions): Promise<AiResult<string>> {
    const result = await this.callApi(
      'You are a professional social media content strategist. Create engaging, platform-optimized content.',
      prompt,
      options
    );
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('google', result.model, result.promptTokens, result.completionTokens),
      provider: 'google',
      model: result.model,
    };
  }

  public async rewrite(text: string, tone: string, options?: AiCompletionOptions): Promise<AiResult<string>> {
    const result = await this.callApi(
      `Rewrite the text in a ${tone} tone for social media. Return only the rewritten text.`,
      text,
      options
    );
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('google', result.model, result.promptTokens, result.completionTokens),
      provider: 'google',
      model: result.model,
    };
  }

  public async summarize(text: string, options?: AiCompletionOptions): Promise<AiResult<string>> {
    const result = await this.callApi(
      'Summarize the following content concisely. Return only the summary.',
      text,
      { ...options, model: options?.model ?? 'gemini-1.5-flash', maxTokens: 300 }
    );
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('google', result.model, result.promptTokens, result.completionTokens),
      provider: 'google',
      model: result.model,
    };
  }

  public async classifySentiment(text: string): Promise<AiResult<SentimentClassificationResult>> {
    const result = await this.callApi(
      `Classify sentiment. Return ONLY valid JSON: {"sentiment":"positive|neutral|negative|mixed","score":<-1.0 to 1.0>,"confidence":<0.0 to 1.0>,"keyThemes":["theme"]}`,
      text,
      { model: 'gemini-1.5-flash', maxTokens: 150, temperature: 0 }
    );
    let parsed: SentimentClassificationResult = { sentiment: 'neutral', score: 0, confidence: 0.5, keyThemes: [] };
    try { parsed = JSON.parse(result.text) as SentimentClassificationResult; } catch { /* keep defaults */ }
    return {
      content: parsed,
      usage: AiPricingRegistry.createUsage('google', result.model, result.promptTokens, result.completionTokens),
      provider: 'google',
      model: result.model,
    };
  }

  public async generateHashtags(text: string, count = 5): Promise<AiResult<HashtagSuggestionResult>> {
    const result = await this.callApi(
      `Generate exactly ${count} hashtags. Return ONLY JSON: {"hashtags":["#tag"],"trendingScore":<0-100>}`,
      text,
      { model: 'gemini-1.5-flash', maxTokens: 150, temperature: 0.3 }
    );
    let parsed: HashtagSuggestionResult = { hashtags: [], trendingScore: 50 };
    try { parsed = JSON.parse(result.text) as HashtagSuggestionResult; } catch { /* keep defaults */ }
    return {
      content: parsed,
      usage: AiPricingRegistry.createUsage('google', result.model, result.promptTokens, result.completionTokens),
      provider: 'google',
      model: result.model,
    };
  }
}
