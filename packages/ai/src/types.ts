export type AiProviderName = 'openai' | 'anthropic' | 'google' | 'mock';

export type AiFeature =
  | 'generate'
  | 'rewrite'
  | 'summarize'
  | 'hashtags'
  | 'sentiment'
  | 'improve'
  | 'adapt';

export interface AiCapabilities {
  generateText: boolean;
  rewriteText: boolean;
  summarize: boolean;
  classifySentiment: boolean;
  generateHashtags: boolean;
  analyzeContent: boolean;
}

export interface AiCompletionOptions {
  model?: string;
  temperature?: number;
  maxTokens?: number;
  tone?: 'engaging' | 'professional' | 'concise' | 'humorous' | 'urgent';
  targetPlatform?: string;
}

export interface AiGenerationRequest {
  organizationId: string;
  userId: string;
  feature: AiFeature;
  prompt: string;
  model?: string;
  provider?: AiProviderName;
  temperature?: number;
  maxTokens?: number;
  metadata?: Record<string, unknown>;
}

export interface AiPricingEntry {
  provider: AiProviderName;
  model: string;
  inputPer1kTokens: number;  // USD
  outputPer1kTokens: number; // USD
}

export interface AiUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
  estimatedCostUsd: number;
}

export interface AiResult<T = string> {
  content: T;
  usage: AiUsage;
  provider: AiProviderName;
  model: string;
  finishReason?: string;
}

export interface SentimentClassificationResult {
  sentiment: 'positive' | 'neutral' | 'negative' | 'mixed';
  score: number; // -1.0 to 1.0
  confidence: number; // 0.0 to 1.0
  keyThemes?: string[];
}

export interface HashtagSuggestionResult {
  hashtags: string[];
  trendingScore?: number;
}

export interface AiProvider {
  name: AiProviderName;
  capabilities(): AiCapabilities;
  generateText(prompt: string, options?: AiCompletionOptions): Promise<AiResult<string>>;
  rewrite(text: string, tone: string, options?: AiCompletionOptions): Promise<AiResult<string>>;
  summarize(text: string, options?: AiCompletionOptions): Promise<AiResult<string>>;
  classifySentiment(text: string): Promise<AiResult<SentimentClassificationResult>>;
  generateHashtags(text: string, count?: number): Promise<AiResult<HashtagSuggestionResult>>;
}
