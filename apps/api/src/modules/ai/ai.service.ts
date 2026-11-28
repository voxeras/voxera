import { generateImages, ImageGenerationError, type ImageAspect } from '@voxera/ai';
import { mediaService } from '../media/media.service';
import { storageService } from '../../common/services/storage.service';
import { v4 as uuidv4 } from 'uuid';
import {
  defaultRegistry,
  OpenAiProvider,
  AnthropicProvider,
  GoogleAiProvider,
  type AiProviderName,
} from '@voxera/ai';
import { AiUsageModel } from '@voxera/db/models/ai-usage.model';
import { entitlementService } from '../billing/entitlement.service';
import { config } from '../../config/index';
import { BadRequestError } from '../../common/errors/bad-request-error';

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

  const defaultProvider = ai.defaultProvider as AiProviderName | undefined;
  const registered = defaultRegistry.listRegistered().filter((name): name is Exclude<AiProviderName, 'mock'> => name !== 'mock');
  if (defaultProvider && defaultProvider !== 'mock' && registered.includes(defaultProvider)) {
    defaultRegistry.setDefault(defaultProvider);
  } else if (registered[0]) {
    defaultRegistry.setDefault(registered[0]);
  }
}

initRegistry();

/** AI credits per generated image (text requests use 3–10). */
export const IMAGE_CREDITS = 50;

async function reserveQuota(organizationId: string, credits: number): Promise<void> {
  await entitlementService.reserveAiCredits(organizationId, credits);
}

async function releaseQuota(organizationId: string, credits: number): Promise<void> {
  await entitlementService.releaseAiCredits(organizationId, credits);
}

// ── AiService ─────────────────────────────────────────────────────────────────
export class AiService {
  private getProvider(requestedProvider?: string) {
    if (requestedProvider === 'mock') {
      throw new BadRequestError('AI is not configured. Add an OpenAI, Anthropic, or Google key.');
    }
    const provider = defaultRegistry.resolve(requestedProvider as AiProviderName | undefined);
    if (!provider || provider.name === 'mock') {
      throw new BadRequestError('AI is not configured. Add an OpenAI, Anthropic, or Google key.');
    }
    return provider;
  }

  /**
   * Generates images and saves them to the media library. Each image uses IMAGE_CREDITS AI
   * credits; credits are released if generation fails.
   */
  public async generateImages(
    tenant: { organizationId: string; workspaceId?: string | null },
    userId: string,
    input: { prompt: string; aspect: ImageAspect; count: number; brandColors?: string[] }
  ) {
    const organizationId = tenant.organizationId;
    const count = Math.min(Math.max(Math.floor(input.count), 1), 4);
    const credits = IMAGE_CREDITS * count;
    const requestId = uuidv4();
    const prompt = input.brandColors?.length
      ? `${input.prompt.trim()}\n\nUse this colour palette where it fits naturally: ${input.brandColors.slice(0, 6).join(', ')}.`
      : input.prompt.trim();
    await reserveQuota(organizationId, credits);
    let result;
    try {
      result = await generateImages({ prompt, aspect: input.aspect, count }, { openai: config.ai.openaiApiKey, google: config.ai.googleAiApiKey });
    } catch (err) {
      await releaseQuota(organizationId, credits);
      await AiUsageModel.create({ organizationId, userId, requestId, feature: 'image', provider: 'none', aiModel: 'unknown', promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0, status: 'failed' });
      if (err instanceof ImageGenerationError) throw new BadRequestError(err.message);
      throw err;
    }
    const assets = [];
    for (const [i, image] of result.images.entries()) {
      const asset = await mediaService.createAssetFromBuffer(userId, tenant as never, {
        filename: `ai-image-${Date.now()}-${i + 1}.png`,
        mimeType: image.mimeType,
        body: image.bytes,
      });
      asset.metadata = { ...(asset.metadata || {}), aiGenerated: true, prompt: input.prompt.slice(0, 1000), aiProvider: result.provider, aiModel: result.model };
      asset.markModified('metadata');
      await asset.save();
      assets.push({ ...asset.toObject(), url: storageService.getReadUrl(asset.storageKey) });
    }
    // Credits for images the service didn't return are given back.
    if (result.images.length < count) await releaseQuota(organizationId, IMAGE_CREDITS * (count - result.images.length));
    await AiUsageModel.create({ organizationId, userId, requestId, feature: 'image', provider: result.provider, aiModel: result.model, promptTokens: 0, completionTokens: 0, totalTokens: 0, estimatedCostUsd: 0, status: 'success' });
    return { assets, creditsUsed: IMAGE_CREDITS * result.images.length, provider: result.provider };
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
      await releaseQuota(organizationId, 10);
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'generate',
        provider: options?.provider ?? 'none', aiModel: options?.model ?? 'unknown',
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
      await releaseQuota(organizationId, 5);
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'rewrite',
        provider: options?.provider ?? 'none', aiModel: options?.model ?? 'unknown',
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
      await releaseQuota(organizationId, 5);
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'summarize',
        provider: options?.provider ?? 'none', aiModel: options?.model ?? 'unknown',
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
      await releaseQuota(organizationId, 3);
      await AiUsageModel.create({
        organizationId, userId, requestId, feature: 'hashtags',
        provider: options?.provider ?? 'none', aiModel: options?.model ?? 'unknown',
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
    const entitlement = await entitlementService.getEntitlement(organizationId);
    entitlementService.assertWritable(entitlement);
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
    return defaultRegistry.listRegistered()
      .filter((name) => name !== 'mock')
      .map((name) => ({
        name,
        isDefault: name === defaultRegistry.getDefault(),
        capabilities: defaultRegistry.getCapabilities(name),
      }));
  }
}
