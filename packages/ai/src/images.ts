/**
 * Image generation. OpenAI gpt-image-1 when an OpenAI key is set, otherwise Google Imagen.
 * Returns raw PNG bytes; callers store them as media assets.
 */
export type ImageAspect = 'square' | 'portrait' | 'landscape';

export interface GeneratedImage {
  bytes: Buffer;
  mimeType: 'image/png';
}

export interface ImageGenerationResult {
  images: GeneratedImage[];
  provider: 'openai' | 'google';
  model: string;
}

const OPENAI_SIZES: Record<ImageAspect, string> = { square: '1024x1024', portrait: '1024x1536', landscape: '1536x1024' };
const GOOGLE_RATIOS: Record<ImageAspect, string> = { square: '1:1', portrait: '9:16', landscape: '16:9' };

export class ImageGenerationError extends Error {
  constructor(message: string, public readonly blocked = false) {
    super(message);
  }
}

export async function generateImages(
  input: { prompt: string; aspect: ImageAspect; count: number },
  keys: { openai?: string; google?: string },
  fetchImpl: typeof fetch = fetch
): Promise<ImageGenerationResult> {
  const count = Math.min(Math.max(Math.floor(input.count), 1), 4);
  if (keys.openai) {
    const res = await fetchImpl('https://api.openai.com/v1/images/generations', {
      method: 'POST',
      headers: { Authorization: `Bearer ${keys.openai}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: 'gpt-image-1', prompt: input.prompt, size: OPENAI_SIZES[input.aspect], n: count }),
      signal: AbortSignal.timeout(120_000),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      const blocked = body?.error?.code === 'moderation_blocked' || /safety|moderation/i.test(body?.error?.message || '');
      throw new ImageGenerationError(blocked ? 'That prompt was blocked by the image safety filter. Try describing it differently.' : `Image generation failed: ${body?.error?.message || res.status}`, blocked);
    }
    const images = (body.data || []).filter((d: any) => d.b64_json).map((d: any) => ({ bytes: Buffer.from(d.b64_json, 'base64'), mimeType: 'image/png' as const }));
    if (!images.length) throw new ImageGenerationError('The image service returned no images.');
    return { images, provider: 'openai', model: 'gpt-image-1' };
  }
  if (keys.google) {
    const model = 'imagen-3.0-generate-002';
    const res = await fetchImpl(`https://generativelanguage.googleapis.com/v1beta/models/${model}:predict`, {
      method: 'POST',
      headers: { 'x-goog-api-key': keys.google, 'Content-Type': 'application/json' },
      body: JSON.stringify({ instances: [{ prompt: input.prompt }], parameters: { sampleCount: count, aspectRatio: GOOGLE_RATIOS[input.aspect] } }),
      signal: AbortSignal.timeout(120_000),
    });
    const body: any = await res.json().catch(() => ({}));
    if (!res.ok) throw new ImageGenerationError(`Image generation failed: ${body?.error?.message || res.status}`);
    const images = (body.predictions || []).filter((p: any) => p.bytesBase64Encoded).map((p: any) => ({ bytes: Buffer.from(p.bytesBase64Encoded, 'base64'), mimeType: 'image/png' as const }));
    // Imagen silently drops images its safety filter removes.
    if (!images.length) throw new ImageGenerationError('No image was returned. The prompt may have been blocked by the safety filter.', true);
    return { images, provider: 'google', model };
  }
  throw new ImageGenerationError('Image generation isn’t set up. Add an OpenAI or Google AI key.');
}
