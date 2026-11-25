import { EmailProvider } from './email.provider';
import { SendGridEmailProvider } from './sendgrid.provider';
import { ResendEmailProvider } from './resend.provider';
import { MockEmailProvider } from './mock.provider';
import { config } from '../../../config/index';
import { emailCopy } from './email-copy';

export interface IEmailService {
  sendVerificationEmail(email: string, token: string, firstName: string, locale?: string): Promise<boolean>;
  sendPasswordResetEmail(email: string, token: string, firstName: string, locale?: string): Promise<boolean>;
  sendInvitationEmail(
    email: string,
    orgName: string,
    role: string,
    token: string,
    inviterName: string,
    locale?: string
  ): Promise<boolean>;
  sendInboxAssignmentEmail(
    email: string,
    firstName: string,
    customerName: string,
    commentText: string,
    inboxUrl: string
  ): Promise<boolean>;
  sendScheduledReportEmail(
    email: string,
    title: string,
    description: string,
    sections: string[],
    format: string,
    reportUrl: string
  ): Promise<boolean>;
  getProvider(): EmailProvider;
  setProvider(provider: EmailProvider): void;
}

export class EmailService implements IEmailService {
  private provider: EmailProvider;

  constructor(provider?: EmailProvider) {
    if (provider) {
      this.provider = provider;
    } else if (config.nodeEnv === 'test') {
      this.provider = new MockEmailProvider();
    } else if (config.email?.resendApiKey) {
      this.provider = new ResendEmailProvider();
    } else if (config.sendgrid.apiKey) {
      this.provider = new SendGridEmailProvider();
    } else {
      this.provider = new MockEmailProvider();
    }
  }

  setProvider(provider: EmailProvider): void {
    this.provider = provider;
  }

  getProvider(): EmailProvider {
    return this.provider;
  }

  async sendVerificationEmail(email: string, token: string, firstName: string, locale?: string): Promise<boolean> {
    const copy = emailCopy(locale);
    const verifyUrl = `${config.appUrl}/verify-email?token=${token}`;
    const html = emailHtml(copy.verifyTitle(firstName), copy.verifyBody, verifyUrl, copy.verifyAction, copy.verifyFoot);
    return this.provider.sendEmail({ to: email, subject: copy.verifySubject, html });
  }

  async sendPasswordResetEmail(email: string, token: string, firstName: string, locale?: string): Promise<boolean> {
    const copy = emailCopy(locale);
    const resetUrl = `${config.appUrl}/reset-password?token=${token}`;
    const html = emailHtml(copy.resetTitle, `${copy.resetHello(firstName)} ${copy.resetBody}`, resetUrl, copy.resetAction, copy.resetFoot);
    return this.provider.sendEmail({ to: email, subject: copy.resetSubject, html });
  }

  async sendInvitationEmail(
    email: string,
    orgName: string,
    role: string,
    token: string,
    inviterName: string,
    locale?: string
  ): Promise<boolean> {
    const copy = emailCopy(locale);
    const inviteUrl = `${config.appUrl}/invitations/${token}`;
    const html = emailHtml(copy.inviteTitle(orgName), copy.inviteBody(inviterName, orgName, role), inviteUrl, copy.inviteAction, copy.inviteFoot);
    return this.provider.sendEmail({ to: email, subject: copy.inviteSubject(orgName), html });
  }

  async sendInboxAssignmentEmail(
    email: string,
    firstName: string,
    customerName: string,
    commentText: string,
    inboxUrl: string
  ): Promise<boolean> {
    const preview = commentText.replace(/\s+/g, ' ').trim().slice(0, 180);
    const body = `${firstName}, ${customerName} wrote: ${preview || 'A new conversation is waiting.'}`;
    const html = emailHtml('A conversation was assigned to you', body, inboxUrl, 'Open inbox', 'You can reply from Voxera.');
    return this.provider.sendEmail({ to: email, subject: 'A conversation was assigned to you', html });
  }

  async sendScheduledReportEmail(
    email: string,
    title: string,
    description: string,
    sections: string[],
    format: string,
    reportUrl: string
  ): Promise<boolean> {
    const sectionLines = sections.length ? sections.join(', ') : 'No sections';
    const body = `${description || title}. Sections: ${sectionLines}. Format: ${format}.`;
    const html = emailHtml(title, body, reportUrl, 'Open report', 'This report was sent on the schedule saved in Voxera.');
    return this.provider.sendEmail({ to: email, subject: title, html });
  }
}

function emailHtml(title: string, body: string, href: string, action: string, foot: string): string {
  return `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
      <h2>${title}</h2>
      <p>${body}</p>
      <p style="margin: 24px 0;">
        <a href="${href}" style="background-color: #4f46e5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold;">
          ${action}
        </a>
      </p>
      <p style="color: #64748b; font-size: 14px;">${foot}</p>
    </div>
  `;
}

export const emailService = new EmailService();
