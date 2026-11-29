import pino from 'pino';
import { MediaProcessingProcessor } from '../src/processors/media/media-processing.processor';
import { LinkPreviewProcessor } from '../src/processors/link-preview/link-preview.processor';
import { ContentValidationProcessor } from '../src/processors/validation/content-validation.processor';
import { ApprovalWorkflowProcessor } from '../src/processors/approvals/approval.processor';

describe('Worker Processors (Phase 5 Suite)', () => {
  const logger = pino({ level: 'silent' });
  const config = { redisUrl: 'redis://localhost:6379' };

  describe('MediaProcessingProcessor', () => {
    it('should initialize with correct queue name and processor name', () => {
      const processor = new MediaProcessingProcessor(logger, config);
      expect((processor as any).queueName).toBe('media-processing');
      expect((processor as any).processorName).toBe('MediaProcessingProcessor');
    });
  });

  describe('LinkPreviewProcessor', () => {
    it('should initialize with correct queue name', () => {
      const processor = new LinkPreviewProcessor(logger, config);
      expect((processor as any).queueName).toBe('link-preview');
      expect((processor as any).processorName).toBe('LinkPreviewProcessor');
    });
  });

  describe('ContentValidationProcessor', () => {
    it('should initialize with correct queue name', () => {
      const processor = new ContentValidationProcessor(logger, config);
      expect((processor as any).queueName).toBe('content-validation');
      expect((processor as any).processorName).toBe('ContentValidationProcessor');
    });
  });

  describe('ApprovalWorkflowProcessor', () => {
    it('should initialize with correct queue name', () => {
      const processor = new ApprovalWorkflowProcessor(logger, config);
      expect((processor as any).queueName).toBe('approvals');
      expect((processor as any).processorName).toBe('ApprovalWorkflowProcessor');
    });
  });
});
