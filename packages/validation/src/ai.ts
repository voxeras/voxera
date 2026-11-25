import { z } from 'zod';

export const aiGenerateSchema = z.object({
  prompt: z.string().min(3).max(4000),
  tone: z.enum(['engaging', 'professional', 'concise', 'humorous', 'urgent']).optional().default('engaging'),
  targetPlatform: z.string().optional(),
  maxTokens: z.number().min(10).max(2000).optional(),
  temperature: z.number().min(0).max(2).optional(),
  provider: z.enum(['openai', 'anthropic', 'google', 'mock']).optional(),
  model: z.string().optional(),
});

export const aiRewriteSchema = z.object({
  text: z.string().min(1).max(4000),
  tone: z.enum(['engaging', 'professional', 'concise', 'clear', 'humorous', 'urgent']).optional().default('engaging'),
  provider: z.enum(['openai', 'anthropic', 'google', 'mock']).optional(),
  model: z.string().optional(),
});

export const aiSummarizeSchema = z.object({
  text: z.string().min(10).max(10000),
  provider: z.enum(['openai', 'anthropic', 'google', 'mock']).optional(),
  model: z.string().optional(),
});

export const aiHashtagsSchema = z.object({
  text: z.string().min(1).max(4000),
  count: z.number().min(1).max(30).optional().default(5),
  provider: z.enum(['openai', 'anthropic', 'google', 'mock']).optional(),
  model: z.string().optional(),
});

export const aiSentimentSchema = z.object({
  text: z.string().min(1).max(4000),
  provider: z.enum(['openai', 'anthropic', 'google', 'mock']).optional(),
  model: z.string().optional(),
});
