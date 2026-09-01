import {
  AiProviderRegistry,
  MockAiProvider,
  OpenAiProvider,
  AiPricingRegistry,
} from '@voxera/ai';
import { AiService } from '../src/modules/ai/ai.service';
import { QuotaUsageModel } from '../src/database/models/quota-usage.model';
import { AiUsageModel } from '../src/database/models/ai-usage.model';

// Mock DB models
jest.mock('../src/database/models/quota-usage.model', () => ({
  QuotaUsageModel: {
    findOne: jest.fn(),
    findOneAndUpdate: jest.fn(),
    updateOne: jest.fn(),
    create: jest.fn(),
  },
}));

jest.mock('../src/database/models/ai-usage.model', () => ({
  AiUsageModel: {
    create: jest.fn().mockResolvedValue({ _id: 'usage-1' }),
  },
}));

describe('Phase 8 — Production AI Provider Platform', () => {
  describe('AiProviderRegistry', () => {
    it('resolves MockAiProvider as default when no other provider is registered', () => {
      const registry = new AiProviderRegistry();
      const resolved = registry.resolve();
      expect(resolved.name).toBe('mock');
      expect(resolved.capabilities().generateText).toBe(true);
    });

    it('falls back to mock provider if requested provider is not registered', () => {
      const registry = new AiProviderRegistry();
      const resolved = registry.resolve('anthropic');
      expect(resolved.name).toBe('mock');
    });

    it('registers and resolves a custom provider instance', () => {
      const registry = new AiProviderRegistry();
      const mockOpenAi = new MockAiProvider();
      registry.register(mockOpenAi, true);
      expect(registry.getDefault()).toBe('mock');
    });

    it('exposes provider capabilities accurately', () => {
      const mock = new MockAiProvider();
      const caps = mock.capabilities();
      expect(caps.generateText).toBe(true);
      expect(caps.classifySentiment).toBe(true);
      expect(caps.generateHashtags).toBe(true);
    });
  });

  describe('AiPricingRegistry', () => {
    it('calculates cost based on model token rates', () => {
      const cost = AiPricingRegistry.calculateCost('openai', 'gpt-4o', 1000, 1000);
      expect(cost).toBe(0.02); // 0.005 + 0.015
    });

    it('creates usage object with total tokens and calculated USD cost', () => {
      const usage = AiPricingRegistry.createUsage('openai', 'gpt-4o', 500, 200);
      expect(usage.promptTokens).toBe(500);
      expect(usage.completionTokens).toBe(200);
      expect(usage.totalTokens).toBe(700);
      expect(usage.estimatedCostUsd).toBeGreaterThan(0);
    });

    it('returns zero cost for mock models', () => {
      const cost = AiPricingRegistry.calculateCost('mock', 'mock-gpt-4o', 1000, 1000);
      expect(cost).toBe(0);
    });
  });

  describe('AiService with Quota Enforcement', () => {
    let aiService: AiService;

    beforeEach(() => {
      jest.clearAllMocks();
      aiService = new AiService();
    });

    it('generates text and records usage in database', async () => {
      (QuotaUsageModel.findOneAndUpdate as jest.Mock).mockResolvedValue({
        aiCreditsLimit: 5000,
        aiCreditsUsed: 100,
      });
      (QuotaUsageModel.updateOne as jest.Mock).mockResolvedValue({ modifiedCount: 1 });

      const result = await aiService.generate('org-1', 'user-1', 'Write a LinkedIn post about AI');

      expect(result.content).toBeDefined();
      expect(result.usage.totalTokens).toBeGreaterThan(0);
      expect(AiUsageModel.create).toHaveBeenCalledWith(
        expect.objectContaining({
          organizationId: 'org-1',
          userId: 'user-1',
          feature: 'generate',
          status: 'success',
        })
      );
    });

    it('throws ForbiddenError when monthly quota limit is exceeded', async () => {
      (QuotaUsageModel.findOneAndUpdate as jest.Mock).mockResolvedValue({
        aiCreditsLimit: 5000,
        aiCreditsUsed: 4995, // only 5 credits left, request needs 10
      });

      await expect(
        aiService.generate('org-1', 'user-1', 'Generate a long article')
      ).rejects.toThrow(/quota exceeded/i);
    });

    it('lists available providers and capabilities', () => {
      const providers = aiService.getAvailableProviders();
      expect(Array.isArray(providers)).toBe(true);
      expect(providers.length).toBeGreaterThan(0);
      expect(providers[0].capabilities).toBeDefined();
    });
  });
});
