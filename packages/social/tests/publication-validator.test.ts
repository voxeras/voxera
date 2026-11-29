import { PublicationValidator } from '../src/validation/publication.validator';

describe('PublicationValidator (Phase 5 Suite)', () => {
  it('should validate valid X post within text length', () => {
    const result = PublicationValidator.validate({
      provider: 'x',
      accountType: 'x_user',
      content: {
        text: 'Announcing our new feature! Check it out.',
        hashtags: ['saas', 'launch'],
      },
    });

    expect(result.valid).toBe(true);
    expect(result.errors).toHaveLength(0);
  });

  it('should reject X post exceeding 280 characters', () => {
    const longText = 'a'.repeat(281);
    const result = PublicationValidator.validate({
      provider: 'x',
      accountType: 'x_user',
      content: { text: longText },
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'TEXT_LENGTH_EXCEEDED',
        }),
      ])
    );
  });

  it('should reject threads on providers that do not support threads', () => {
    const result = PublicationValidator.validate({
      provider: 'linkedin',
      accountType: 'linkedin_organization',
      content: { text: 'Main post' },
      thread: [
        { position: 1, text: 'Second part of thread' },
      ],
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'THREADS_NOT_SUPPORTED',
        }),
      ])
    );
  });

  it('should reject Pinterest pin without boardId', () => {
    const result = PublicationValidator.validate({
      provider: 'pinterest',
      accountType: 'pinterest_user',
      content: { text: 'Inspirational photo' },
      mediaAssets: [
        {
          id: 'media-1',
          mediaType: 'image',
          mimeType: 'image/jpeg',
        },
      ],
      providerOptions: {},
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'PINTEREST_BOARD_REQUIRED',
        }),
      ])
    );
  });

  it('should reject YouTube publication without video attachment', () => {
    const result = PublicationValidator.validate({
      provider: 'youtube',
      accountType: 'youtube_channel',
      targetType: 'video',
      content: { text: 'New video overview' },
      mediaAssets: [
        {
          id: 'media-img',
          mediaType: 'image',
          mimeType: 'image/jpeg',
        },
      ],
    });

    expect(result.valid).toBe(false);
    expect(result.errors).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'YOUTUBE_VIDEO_REQUIRED',
        }),
      ])
    );
  });

  it('should issue warning for unclickable link in Instagram caption', () => {
    const result = PublicationValidator.validate({
      provider: 'meta',
      accountType: 'instagram_business',
      content: {
        text: 'Check our link in bio',
        linkUrl: 'https://voxera.io/blog/post-1',
      },
      mediaAssets: [
        {
          id: 'media-ig',
          mediaType: 'image',
          mimeType: 'image/jpeg',
        },
      ],
    });

    expect(result.valid).toBe(true);
    expect(result.warnings).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          code: 'INSTAGRAM_LINK_NOT_CLICKABLE',
        }),
      ])
    );
  });
});
