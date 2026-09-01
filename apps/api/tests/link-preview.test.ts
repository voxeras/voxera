import { LinkPreviewService } from '../src/modules/link-previews/link-preview.service';
import { LinkPreviewModel } from '../src/database/models/link-preview.model';
import { BadRequestError } from '../src/common/errors/bad-request-error';

describe('Link Preview Service & SSRF Protection (Phase 5 Suite)', () => {
  let linkPreviewService: LinkPreviewService;

  beforeEach(() => {
    jest.clearAllMocks();
    linkPreviewService = new LinkPreviewService();
  });

  describe('SSRF Protection', () => {
    it('should reject loopback URL 127.0.0.1', async () => {
      await expect(
        linkPreviewService.getLinkPreview('http://127.0.0.1:8080/secret')
      ).rejects.toThrow(BadRequestError);
    });

    it('should reject private subnet URL 10.0.0.1', async () => {
      await expect(
        linkPreviewService.getLinkPreview('http://10.0.0.1/admin')
      ).rejects.toThrow(BadRequestError);
    });

    it('should reject AWS metadata IP 169.254.169.254', async () => {
      await expect(
        linkPreviewService.getLinkPreview('http://169.254.169.254/latest/meta-data/')
      ).rejects.toThrow(BadRequestError);
    });

    it('should reject internal hostnames', async () => {
      await expect(
        linkPreviewService.getLinkPreview('http://kubernetes.default.svc.cluster.local')
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('Caching & Deduplication', () => {
    it('should return cached entry when not expired', async () => {
      const mockCached = {
        normalizedUrl: 'https://voxera.io/blog/announcement',
        title: 'Voxera Announcement',
        description: 'New platform release',
        expiresAt: new Date(Date.now() + 100000),
      };

      jest.spyOn(LinkPreviewModel, 'findOne').mockResolvedValue(mockCached as any);

      const result = await linkPreviewService.getLinkPreview('https://voxera.io/blog/announcement#top');

      expect(result.title).toBe('Voxera Announcement');
      expect(LinkPreviewModel.findOne).toHaveBeenCalledWith(
        expect.objectContaining({
          normalizedUrl: 'https://voxera.io/blog/announcement',
        })
      );
    });
  });
});
