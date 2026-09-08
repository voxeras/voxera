import { EmailProvider, SendEmailOptions } from './email.provider';
import { config } from '../../../config/index';
import { logger } from '../../../common/utils/logger';

export class ResendEmailProvider implements EmailProvider {
  private readonly apiKey: string;
  private readonly fromEmail: string;

  constructor(apiKey?: string, fromEmail?: string) {
    this.apiKey = apiKey || config.email?.resendApiKey || '';
    this.fromEmail = fromEmail || config.email?.fromEmail || 'Voxera <onboarding@resend.dev>';
  }

  async sendEmail(options: SendEmailOptions): Promise<boolean> {
    if (!this.apiKey) {
      logger.warn({ to: options.to, subject: options.subject }, 'Resend API key not configured. Email suppressed.');
      return false;
    }

    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: this.fromEmail,
          to: [options.to],
          subject: options.subject,
          html: options.html,
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error({ status: response.status, error: errorText }, 'Failed to send email via Resend');
        return false;
      }

      logger.info({ to: options.to, subject: options.subject }, 'Email sent successfully via Resend');
      return true;
    } catch (error) {
      logger.error({ error }, 'Exception occurred while sending email via Resend');
      return false;
    }
  }
}
