import { generateImages } from '@voxera/ai';
import { AiService, IMAGE_CREDITS } from '../src/modules/ai/ai.service';
import { entitlementService } from '../src/modules/billing/entitlement.service';
import { mediaService } from '../src/modules/media/media.service';
import { AiUsageModel } from '@voxera/db/models/ai-usage.model';
import { config } from '../src/config/index';

const png = Buffer.from('fakepng').toString('base64');
const json = (body: unknown, ok = true) => ({ ok, status: ok ? 200 : 400, json: async () => body });

describe('image providers', () => {
  it('uses OpenAI with the right size for the aspect', async () => {
    const fetch = jest.fn().mockResolvedValue(json({ data: [{ b64_json: png }, { b64_json: png }] }));
    const r = await generateImages({ prompt: 'a cafe', aspect: 'portrait', count: 2 }, { openai: 'k' }, fetch as never);
    expect(r).toMatchObject({ provider: 'openai', model: 'gpt-image-1' });
    expect(r.images).toHaveLength(2);
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ size: '1024x1536', n: 2 });
  });
  it('falls back to Google Imagen and caps the count at 4', async () => {
    const fetch = jest.fn().mockResolvedValue(json({ predictions: [{ bytesBase64Encoded: png }] }));
    const r = await generateImages({ prompt: 'x', aspect: 'landscape', count: 9 }, { google: 'g' }, fetch as never);
    expect(r.provider).toBe('google');
    expect(JSON.parse(fetch.mock.calls[0][1].body).parameters).toEqual({ sampleCount: 4, aspectRatio: '16:9' });
    expect(fetch.mock.calls[0][1].headers['x-goog-api-key']).toBe('g');
  });
  it('explains safety blocks and missing keys', async () => {
    await expect(generateImages({ prompt: 'x', aspect: 'square', count: 1 }, { openai: 'k' }, jest.fn().mockResolvedValue(json({ error: { code: 'moderation_blocked', message: 'no' } }, false)) as never)).rejects.toThrow(/safety filter/);
    await expect(generateImages({ prompt: 'x', aspect: 'square', count: 1 }, {})).rejects.toThrow(/isn’t set up/);
  });
});

describe('AI images in Voxera', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(AiUsageModel, 'create').mockResolvedValue({} as never);
  });

  it('reserves credits per image, saves to media, and refunds images not returned', async () => {
    (config as any).ai.openaiApiKey = 'k';
    const reserve = jest.spyOn(entitlementService, 'reserveAiCredits').mockResolvedValue(undefined as never);
    const release = jest.spyOn(entitlementService, 'releaseAiCredits').mockResolvedValue(undefined as never);
    global.fetch = jest.fn().mockResolvedValue(json({ data: [{ b64_json: png }] })) as never;
    const save = jest.fn();
    jest.spyOn(mediaService, 'createAssetFromBuffer').mockResolvedValue({ metadata: {}, markModified: jest.fn(), save, storageKey: 'k1', toObject: () => ({ _id: 'm1' }) } as never);
    const r = await new AiService().generateImages({ organizationId: 'o', workspaceId: 'w' }, 'u', { prompt: 'summer menu poster', aspect: 'square', count: 2 });
    expect(reserve).toHaveBeenCalledWith('o', IMAGE_CREDITS * 2);
    expect(release).toHaveBeenCalledWith('o', IMAGE_CREDITS);
    expect(r.creditsUsed).toBe(IMAGE_CREDITS);
    expect(r.assets).toHaveLength(1);
  });

  it('gives all credits back when generation fails', async () => {
    (config as any).ai.openaiApiKey = 'k';
    jest.spyOn(entitlementService, 'reserveAiCredits').mockResolvedValue(undefined as never);
    const release = jest.spyOn(entitlementService, 'releaseAiCredits').mockResolvedValue(undefined as never);
    global.fetch = jest.fn().mockResolvedValue(json({ error: { message: 'boom' } }, false)) as never;
    await expect(new AiService().generateImages({ organizationId: 'o', workspaceId: 'w' }, 'u', { prompt: 'x y z', aspect: 'square', count: 3 })).rejects.toThrow(/Image generation failed/);
    expect(release).toHaveBeenCalledWith('o', IMAGE_CREDITS * 3);
  });
});
