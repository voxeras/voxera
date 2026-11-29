import type {
  AiProvider,
  AiProviderName,
  AiCapabilities,
  AiCompletionOptions,
  AiResult,
  SentimentClassificationResult,
  HashtagSuggestionResult,
} from '../types';

export class MockAiProvider implements AiProvider {
  public readonly name: AiProviderName = 'mock';

  public capabilities(): AiCapabilities {
    return {
      generateText: true,
      rewriteText: true,
      summarize: true,
      classifySentiment: true,
      generateHashtags: true,
      analyzeContent: false,
    };
  }

  public async generateText(
    prompt: string,
    _options?: AiCompletionOptions
  ): Promise<AiResult<string>> {
    return {
      content: `[AI Generated Content for: "${prompt.slice(0, 30)}..."] \n\nDiscover how automated multi-platform social workflows empower modern digital growth teams.`,
      usage: { promptTokens: 25, completionTokens: 40, totalTokens: 65, estimatedCostUsd: 0.0001 },
      provider: 'mock',
      model: 'mock-gpt-4o',
    };
  }

  public async rewrite(
    text: string,
    tone: string,
    _options?: AiCompletionOptions
  ): Promise<AiResult<string>> {
    let rewritten = text;
    if (tone === 'engaging') {
      rewritten = `✨ ${text.trim()} \n\nWhat are your thoughts on this? Let us know below! 👇`;
    } else if (tone === 'professional') {
      rewritten = `Executive Brief: ${text.trim()}\n\nKey takeaways demonstrate operational performance efficiency.`;
    } else if (tone === 'concise') {
      rewritten = text.slice(0, 120).trim() + '...';
    } else if (tone === 'clear') {
      rewritten = text.trim();
    }

    return {
      content: rewritten,
      usage: { promptTokens: 30, completionTokens: 45, totalTokens: 75, estimatedCostUsd: 0.0001 },
      provider: 'mock',
      model: 'mock-gpt-4o',
    };
  }

  public async summarize(
    text: string,
    _options?: AiCompletionOptions
  ): Promise<AiResult<string>> {
    return {
      content: `Summary: ${text.slice(0, 100)}...`,
      usage: { promptTokens: 50, completionTokens: 20, totalTokens: 70, estimatedCostUsd: 0.0001 },
      provider: 'mock',
      model: 'mock-gpt-4o',
    };
  }

  public async classifySentiment(
    text: string
  ): Promise<AiResult<SentimentClassificationResult>> {
    const lower = text.toLowerCase();
    let sentiment: 'positive' | 'neutral' | 'negative' | 'mixed' = 'neutral';
    let score = 0.0;

    if (
      lower.includes('great') ||
      lower.includes('awesome') ||
      lower.includes('love') ||
      lower.includes('incredible') ||
      lower.includes('rocks')
    ) {
      sentiment = 'positive';
      score = 0.88;
    } else if (
      lower.includes('bad') ||
      lower.includes('terrible') ||
      lower.includes('fail') ||
      lower.includes('glitch') ||
      lower.includes('broken')
    ) {
      sentiment = 'negative';
      score = -0.75;
    }

    return {
      content: {
        sentiment,
        score,
        confidence: 0.95,
        keyThemes: ['user_feedback', 'product_experience'],
      },
      usage: { promptTokens: 20, completionTokens: 15, totalTokens: 35, estimatedCostUsd: 0.00005 },
      provider: 'mock',
      model: 'mock-classifier',
    };
  }

  public async generateHashtags(
    _text: string,
    _count = 5
  ): Promise<AiResult<HashtagSuggestionResult>> {
    return {
      content: {
        hashtags: ['#socialmedia', '#marketingtech', '#growth', '#voxera', '#automation'],
        trendingScore: 92,
      },
      usage: { promptTokens: 15, completionTokens: 20, totalTokens: 35, estimatedCostUsd: 0.00005 },
      provider: 'mock',
      model: 'mock-tagger',
    };
  }
}
