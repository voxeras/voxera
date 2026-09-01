/**
 * OpenAI Provider — uses openai SDK if available and API key is configured.
 * Falls back gracefully: throws AI_PROVIDER_UNAVAILABLE when key/SDK is absent.
 * No credentials are logged or returned in response payloads.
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

export class OpenAiProvider implements AiProvider {
  public readonly name: AiProviderName = 'openai';
  private readonly apiKey: string;
  private readonly defaultModel: string;

  constructor(apiKey: string, defaultModel = 'gpt-4o') {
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
    const temperature = options?.temperature ?? 0.7;

    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${this.apiKey}`,
      },
      body: JSON.stringify({
        model,
        max_tokens: maxTokens,
        temperature,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => 'unknown error');
      // Never expose API key in error messages
      if (response.status === 401 || response.status === 403) {
        throw new Error('AI_PROVIDER_UNAVAILABLE: Authentication failed');
      }
      if (response.status === 429) {
        throw new Error('AI_PROVIDER_RATE_LIMITED');
      }
      throw new Error(`AI_PROVIDER_ERROR: ${response.status} ${errText.slice(0, 200)}`);
    }

    const data = await response.json() as {
      choices: Array<{ message: { content: string }; finish_reason: string }>;
      usage: { prompt_tokens: number; completion_tokens: number };
      model: string;
    };

    const text = data.choices[0]?.message?.content ?? '';
    return {
      text,
      promptTokens: data.usage?.prompt_tokens ?? 0,
      completionTokens: data.usage?.completion_tokens ?? 0,
      model: data.model ?? model,
    };
  }

  public async generateText(
    prompt: string,
    options?: AiCompletionOptions
  ): Promise<AiResult<string>> {
    const system = 'You are a professional social media content strategist. Create engaging, platform-optimized content.';
    const result = await this.callApi(system, prompt, options);
    const model = result.model;
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('openai', model, result.promptTokens, result.completionTokens),
      provider: 'openai',
      model,
    };
  }

  public async rewrite(
    text: string,
    tone: string,
    options?: AiCompletionOptions
  ): Promise<AiResult<string>> {
    const system = `You are a social media copywriter. Rewrite the given text in a ${tone} tone optimized for social media engagement. Return only the rewritten text, no explanations.`;
    const result = await this.callApi(system, text, options);
    const model = result.model;
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('openai', model, result.promptTokens, result.completionTokens),
      provider: 'openai',
      model,
    };
  }

  public async summarize(
    text: string,
    options?: AiCompletionOptions
  ): Promise<AiResult<string>> {
    const system = 'You are a professional summarizer. Create a concise, clear summary of the provided content. Return only the summary.';
    const result = await this.callApi(system, `Summarize this content:\n\n${text}`, { ...options, maxTokens: 300 });
    const model = result.model;
    return {
      content: result.text,
      usage: AiPricingRegistry.createUsage('openai', model, result.promptTokens, result.completionTokens),
      provider: 'openai',
      model,
    };
  }

  public async classifySentiment(
    text: string
  ): Promise<AiResult<SentimentClassificationResult>> {
    const system = `You are a sentiment analysis expert. Classify the sentiment of the text and respond with ONLY a valid JSON object in this exact format: {"sentiment":"positive|neutral|negative|mixed","score":<-1.0 to 1.0>,"confidence":<0.0 to 1.0>,"keyThemes":["theme1","theme2"]}`;
    const options: AiCompletionOptions = { model: 'gpt-4o-mini', maxTokens: 150, temperature: 0 };
    const result = await this.callApi(system, text, options);
    const model = result.model;

    let parsed: SentimentClassificationResult = {
      sentiment: 'neutral',
      score: 0,
      confidence: 0.5,
      keyThemes: [],
    };
    try {
      parsed = JSON.parse(result.text) as SentimentClassificationResult;
    } catch {
      // keep defaults
    }

    return {
      content: parsed,
      usage: AiPricingRegistry.createUsage('openai', model, result.promptTokens, result.completionTokens),
      provider: 'openai',
      model,
    };
  }

  public async generateHashtags(
    text: string,
    count = 5
  ): Promise<AiResult<HashtagSuggestionResult>> {
    const system = `You are a social media hashtag strategist. Generate exactly ${count} relevant hashtags for the content. Respond with ONLY a JSON object: {"hashtags":["#tag1","#tag2"],"trendingScore":<0-100>}`;
    const options: AiCompletionOptions = { model: 'gpt-4o-mini', maxTokens: 150, temperature: 0.3 };
    const result = await this.callApi(system, text, options);
    const model = result.model;

    let parsed: HashtagSuggestionResult = { hashtags: [], trendingScore: 50 };
    try {
      parsed = JSON.parse(result.text) as HashtagSuggestionResult;
    } catch {
      // keep defaults
    }

    return {
      content: parsed,
      usage: AiPricingRegistry.createUsage('openai', model, result.promptTokens, result.completionTokens),
      provider: 'openai',
      model,
    };
  }
}
