import { EmailProvider, SendEmailOptions } from './email.provider';
import { config } from '../../../config/index';
import { logger } from '../../../common/utils/logger';

export class SendGridEmailProvider implements EmailProvider {
  private readonly apiKey: string;
  private readonly fromEmail: string;

  constructor(apiKey?: string, fromEmail?: string) {
    this.apiKey = apiKey || config.sendgrid.apiKey || '';
    this.fromEmail = fromEmail || config.sendgrid.fromEmail || 'noreply@voxera.io';
  }

  async sendEmail(options: SendEmailOptions): Promise<boolean> {
    if (!this.apiKey) {
      logger.warn({ to: options.to, subject: options.subject }, 'SendGrid API key not configured. Email suppressed.');
      return false;
    }

    try {
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [
            {
              to: [{ email: options.to }],
              subject: options.subject,
            },
          ],
          from: { email: this.fromEmail, name: 'Voxera' },
          content: [
            {
              type: 'text/html',
              value: options.html,
            },
          ],
        }),
      });

      if (!response.ok) {
        const errorText = await response.text();
        logger.error({ status: response.status, error: errorText }, 'Failed to send email via SendGrid');
        return false;
      }

      logger.info({ to: options.to, subject: options.subject }, 'Email sent successfully via SendGrid');
      return true;
    } catch (error) {
      logger.error({ error }, 'Exception occurred while sending email via SendGrid');
      return false;
    }
  }
}
