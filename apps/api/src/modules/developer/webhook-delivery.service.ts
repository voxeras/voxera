import crypto from 'crypto';
import { WebhookDeliveryModel } from '@voxera/db/models/webhook-delivery.model';
import { WebhookEndpointModel } from '@voxera/db/models/webhook-endpoint.model';

export interface DeliverWebhookParams {
  organizationId: string;
  endpointId: string;
  url: string;
  secret: string;
  eventId: string;
  eventType: string;
  payload: Record<string, unknown>;
  maxAttempts?: number;
}

export class WebhookDeliveryService {
  private static readonly TIMEOUT_MS = 10000; // 10s timeout

  /**
   * SSRF protection: reject internal network IP addresses and hostnames.
   */
  public static isSafeUrl(urlString: string): { safe: boolean; reason?: string } {
    try {
      const parsed = new URL(urlString);

      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        return { safe: false, reason: 'Only HTTP and HTTPS URLs are permitted' };
      }

      const host = parsed.hostname.toLowerCase();

      // Disallow loopback, private RFC1918, link-local, and AWS metadata addresses
      if (
        host === 'localhost' ||
        host.endsWith('.localhost') ||
        host === '127.0.0.1' ||
        host === '::1' ||
        host === '0.0.0.0' ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        host.startsWith('169.254.') ||
        /^172\.(1[6-9]|2[0-9]|3[0-1])\./.test(host)
      ) {
        return { safe: false, reason: 'SSRF Protection: destination host is not permitted' };
      }

      return { safe: true };
    } catch {
      return { safe: false, reason: 'Invalid URL format' };
    }
  }

  /**
   * Redact sensitive fields from payload before transmitting or logging.
   */
  public static redactPayload(payload: Record<string, unknown>): Record<string, unknown> {
    const sensitiveKeys = ['password', 'secret', 'token', 'apiKey', 'authorization', 'mfaSecret'];
    const sanitized: Record<string, unknown> = {};

    for (const [k, v] of Object.entries(payload)) {
      if (sensitiveKeys.some((s) => k.toLowerCase().includes(s.toLowerCase()))) {
        sanitized[k] = '[REDACTED]';
      } else if (v && typeof v === 'object' && !Array.isArray(v)) {
        sanitized[k] = this.redactPayload(v as Record<string, unknown>);
      } else {
        sanitized[k] = v;
      }
    }

    return sanitized;
  }

  /**
   * Execute webhook delivery with HMAC signature, timeout, SSRF check, and delivery record.
   */
  public async deliver(params: DeliverWebhookParams): Promise<{
    success: boolean;
    statusCode?: number;
    error?: string;
    deliveryId: string;
  }> {
    const { organizationId, endpointId, url, secret, eventId, eventType, payload } = params;

    // 1. SSRF Check
    const ssrfCheck = WebhookDeliveryService.isSafeUrl(url);
    if (!ssrfCheck.safe) {
      const delivery = await WebhookDeliveryModel.create({
        organizationId,
        endpointId,
        eventType,
        eventId,
        payload: WebhookDeliveryService.redactPayload(payload),
        attemptNumber: 1,
        status: 'failed',
        statusCode: 0,
        error: ssrfCheck.reason,
      });
      return { success: false, error: ssrfCheck.reason, deliveryId: delivery._id.toString() };
    }

    // 2. Prepare payload and HMAC signature
    const sanitizedPayload = WebhookDeliveryService.redactPayload(payload);
    const timestamp = Math.floor(Date.now() / 1000).toString();
    const bodyString = JSON.stringify({
      id: eventId,
      type: eventType,
      data: sanitizedPayload,
      timestamp: parseInt(timestamp, 10),
    });

    const signature = crypto
      .createHmac('sha256', secret)
      .update(`t=${timestamp}.${bodyString}`)
      .digest('hex');

    // 3. Attempt delivery
    let statusCode = 0;
    let responseBodyPreview = '';
    let errorMessage: string | undefined;
    let success = false;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), WebhookDeliveryService.TIMEOUT_MS);

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Voxera-Webhooks/1.0',
          'X-Voxera-Event': eventType,
          'X-Voxera-Delivery': eventId,
          'X-Voxera-Signature': `t=${timestamp},v1=${signature}`,
        },
        body: bodyString,
        signal: controller.signal,
      });

      statusCode = response.status;
      success = response.ok;
      const text = await response.text().catch(() => '');
      responseBodyPreview = text.slice(0, 500);

      if (!success) {
        errorMessage = `HTTP ${statusCode}: ${responseBodyPreview.slice(0, 150)}`;
      }
    } catch (err) {
      errorMessage = err instanceof Error ? err.message : 'Delivery network error';
    } finally {
      clearTimeout(timeout);
    }

    // 4. Record delivery result
    const delivery = await WebhookDeliveryModel.create({
      organizationId,
      endpointId,
      eventType,
      eventId,
      payload: sanitizedPayload,
      attemptNumber: 1, // deliver() makes a single attempt
      status: success ? 'success' : 'failed',
      statusCode: statusCode || undefined,
      responseBody: responseBodyPreview || undefined,
      error: errorMessage,
    });

    // Update endpoint last triggered status
    await WebhookEndpointModel.updateOne(
      { _id: endpointId },
      {
        $set: {
          lastTriggeredAt: new Date(),
          lastStatus: success ? 'success' : 'failed',
        },
      }
    ).catch(() => {});

    return {
      success,
      statusCode: statusCode || undefined,
      error: errorMessage,
      deliveryId: delivery._id.toString(),
    };
  }
}
