import { WebhookDeliveryService } from '../src/modules/developer/webhook-delivery.service';

describe('Phase 8 — Shared Webhook Reliability Layer', () => {
  describe('SSRF Protection', () => {
    it('allows valid external HTTPS URLs', () => {
      const result = WebhookDeliveryService.isSafeUrl('https://api.customer.com/webhook');
      expect(result.safe).toBe(true);
    });

    it('allows valid external HTTP URLs', () => {
      const result = WebhookDeliveryService.isSafeUrl('http://hooks.slack.com/services/123');
      expect(result.safe).toBe(true);
    });

    it('rejects localhost and loopback addresses', () => {
      expect(WebhookDeliveryService.isSafeUrl('http://localhost:8080/webhook').safe).toBe(false);
      expect(WebhookDeliveryService.isSafeUrl('http://127.0.0.1:3000/webhook').safe).toBe(false);
      expect(WebhookDeliveryService.isSafeUrl('http://0.0.0.0:4000').safe).toBe(false);
    });

    it('rejects internal RFC1918 private network addresses', () => {
      expect(WebhookDeliveryService.isSafeUrl('http://10.0.0.1/admin').safe).toBe(false);
      expect(WebhookDeliveryService.isSafeUrl('http://192.168.1.100/webhook').safe).toBe(false);
      expect(WebhookDeliveryService.isSafeUrl('http://172.16.0.5/hook').safe).toBe(false);
    });

    it('rejects cloud metadata IP addresses', () => {
      expect(WebhookDeliveryService.isSafeUrl('http://169.254.169.254/latest/meta-data').safe).toBe(false);
    });

    it('rejects non-HTTP protocols (ftp, file, gopher)', () => {
      expect(WebhookDeliveryService.isSafeUrl('file:///etc/passwd').safe).toBe(false);
      expect(WebhookDeliveryService.isSafeUrl('ftp://example.com').safe).toBe(false);
    });
  });

  describe('Sensitive Payload Redaction', () => {
    it('redacts sensitive credentials before transmitting or logging', () => {
      const payload = {
        title: 'Post Published',
        author: 'Alex',
        password: 'supersecretpassword',
        apiKey: 'sk-1234567890',
        nested: {
          mfaSecret: 'base32secret',
          publicField: 'safe data',
        },
      };

      const redacted = WebhookDeliveryService.redactPayload(payload);

      expect(redacted.title).toBe('Post Published');
      expect(redacted.password).toBe('[REDACTED]');
      expect(redacted.apiKey).toBe('[REDACTED]');
      expect((redacted.nested as any).mfaSecret).toBe('[REDACTED]');
      expect((redacted.nested as any).publicField).toBe('safe data');
    });
  });
});
