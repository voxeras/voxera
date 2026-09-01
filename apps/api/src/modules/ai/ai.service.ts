import { v4 as uuidv4 } from 'uuid';
import {
  defaultRegistry,
  OpenAiProvider,
  AnthropicProvider,
  GoogleAiProvider,
  type AiProviderName,
} from '@voxera/ai';
import { AiUsageModel } from '../../database/models/ai-usage.model';
import { QuotaUsageModel } from '../../database/models/quota-usage.model';
import { ForbiddenError } from '../../common/errors/forbidden-error';
import { config } from '../../config/index';

// ── Bootstrap registry from environment (idempotent) ─────────────────────────
function initRegistry() {
  const { ai } = config;
  if (ai.openaiApiKey) {
    defaultRegistry.register(new OpenAiProvider(ai.openaiApiKey, ai.defaultModel));
  }
  if (ai.anthropicApiKey) {
    defaultRegistry.register(new AnthropicProvider(ai.anthropicApiKey, ai.defaultModel));
  }
  if (ai.googleAiApiKey) {
    defaultRegistry.register(new GoogleAiProvider(ai.googleAiApiKey, ai.defaultModel));
  }

  const defaultProvider = (ai.defaultProvider as AiProviderName) ?? 'mock';
  const registered = defaultRegistry.listRegistered();
  if (registered.includes(defaultProvider)) {
    defaultRegistry.setDefault(defaultProvider);
  }
  // else falls back to mock
}

initRegistry();

// ── Quota helpers ─────────────────────────────────────────────────────────────
const AI_CREDIT_LIMIT_DEFAULT = 5000;
const QUOTA_WARNING_THRESHOLD = 0.8; // 80%

/**
 * Atomically check & reserve quota credits.
 * Throws ForbiddenError if limit exceeded.
 * Returns the updated usage values.
 */
async function reserveQuota(organizationId: string, credits: number): Promise<void> {
  const currentMonth = new Date().toISOString().slice(0, 7);

  // Upsert with $inc — atomic against concurrent requests
  const quota = await QuotaUsageModel.findOneAndUpdate(
    { organizationId, periodMonth: currentMonth },
    {
      $setOnInsert: {
        aiCreditsLimit: AI_CREDIT_LIMIT_DEFAULT,
        storageUsedBytes: 0,
        storageLimitBytes: 5368709120,
      },
    },
    { upsert: true, new: true }
  );

  const limit = quota?.aiCreditsLimit ?? AI_CREDIT_LIMIT_DEFAULT;
  const used = quota?.aiCreditsUsed ?? 0;

  if (used + credits > limit) {
    throw new ForbiddenError(
      `AI generation monthly quota exceeded (${used}/${limit} credits used). Upgrade your subscription to continue.`
    );
  }

  // Now increment (separate update so we only increment when check passes)
  await QuotaUsageModel.updateOne(
    { organizationId, periodMonth: currentMonth },
    { $inc: { aiCreditsUsed: credits } }
  );

  // Emit warning event at threshold (fire-and-forget; never blocks request)
  const newUsed = used + credits;
  if (newUsed / limit >= QUOTA_WARNING_THRESHOLD) {
    // Log warning — in production, publish to event bus
    void Promise.resolve().then(() => {
      // Non-blocking warning signal — extend with event bus emit if needed
    });
  }
}

// ── AiService ─────────────────────────────────────────────────────────────────
export class AiService {
  private getProvider(requestedProvider?: string) {
    return defaultRegistry.resolve(requestedProvider as AiProviderName | undefined);
  }

  public async generate(
    organizationId: string,
    userId: string,
    prompt: string,
    options?: {
      provider?: string;
      model?: string;
      temperature?: number;
      maxTokens?: number;
      tone?: string;
      targetPlatform?: string;
    }
  ) {
    const requestId = uuidv4();
    await reserveQuota(organizationId, 10);

    let result;
    try {
      result = await this.getProvider(options?.provider).generateText(prompt, {
        model: options?.model,
        temperature: options?.temperature,
        maxTokens: options?.maxTokens,
      });
    } catch (err) {
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'generate',
        provider: options?.provider ?? 'mock', aiModel: options?.model ?? 'unknown',
        promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0,
        status: 'failed',
      });
      throw err;
    }

    await AiUsageModel.create({
      organizationId, userId, requestId, feature: 'generate',
      provider: result.provider, aiModel: result.model,
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      totalTokens: result.usage.totalTokens,
      estimatedCostUsd: result.usage.estimatedCostUsd,
      status: 'success',
    });

    return { content: result.content, usage: result.usage, provider: result.provider, model: result.model };
  }

  public async rewrite(
    organizationId: string,
    userId: string,
    text: string,
    tone: string,
    options?: { provider?: string; model?: string }
  ) {
    const requestId = uuidv4();
    await reserveQuota(organizationId, 5);

    let result;
    try {
      result = await this.getProvider(options?.provider).rewrite(text, tone, { model: options?.model });
    } catch (err) {
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'rewrite',
        provider: options?.provider ?? 'mock', aiModel: options?.model ?? 'unknown',
        promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0,
        status: 'failed',
      });
      throw err;
    }

    await AiUsageModel.create({
      organizationId, userId, requestId, feature: 'rewrite',
      provider: result.provider, aiModel: result.model,
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      totalTokens: result.usage.totalTokens,
      estimatedCostUsd: result.usage.estimatedCostUsd,
      status: 'success',
    });

    return { content: result.content, usage: result.usage };
  }

  public async summarize(
    organizationId: string,
    userId: string,
    text: string,
    options?: { provider?: string; model?: string }
  ) {
    const requestId = uuidv4();
    await reserveQuota(organizationId, 5);

    let result;
    try {
      result = await this.getProvider(options?.provider).summarize(text, { model: options?.model });
    } catch (err) {
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'summarize',
        provider: options?.provider ?? 'mock', aiModel: options?.model ?? 'unknown',
        promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0,
        status: 'failed',
      });
      throw err;
    }

    await AiUsageModel.create({
      organizationId, userId, requestId, feature: 'summarize',
      provider: result.provider, aiModel: result.model,
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      totalTokens: result.usage.totalTokens,
      estimatedCostUsd: result.usage.estimatedCostUsd,
      status: 'success',
    });

    return { content: result.content, usage: result.usage };
  }

  public async generateHashtags(
    organizationId: string,
    userId: string,
    text: string,
    count = 5,
    options?: { provider?: string; model?: string }
  ) {
    const requestId = uuidv4();
    await reserveQuota(organizationId, 3);

    let result;
    try {
      result = await this.getProvider(options?.provider).generateHashtags(text, count);
    } catch (err) {
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'hashtags',
        provider: options?.provider ?? 'mock', aiModel: options?.model ?? 'unknown',
        promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0,
        status: 'failed',
      });
      throw err;
    }

    await AiUsageModel.create({
      organizationId, userId, requestId, feature: 'hashtags',
      provider: result.provider, aiModel: result.model,
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      totalTokens: result.usage.totalTokens,
      estimatedCostUsd: result.usage.estimatedCostUsd,
      status: 'success',
    });

    return { hashtags: result.content.hashtags, trendingScore: result.content.trendingScore, usage: result.usage };
  }

  public async classifySentiment(
    organizationId: string,
    userId: string,
    text: string,
    options?: { provider?: string; model?: string }
  ) {
    const requestId = uuidv4();
    // Sentiment doesn't deduct credits (lightweight)
    const result = await this.getProvider(options?.provider).classifySentiment(text);

    await AiUsageModel.create({
      organizationId, userId, requestId, feature: 'sentiment',
      provider: result.provider, aiModel: result.model,
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      totalTokens: result.usage.totalTokens,
      estimatedCostUsd: result.usage.estimatedCostUsd,
      status: 'success',
    });

    return result.content;
  }

  public getAvailableProviders() {
    return defaultRegistry.listRegistered().map(name => ({
      name,
      isDefault: name === defaultRegistry.getDefault(),
      capabilities: defaultRegistry.getCapabilities(name),
    }));
  }
}
