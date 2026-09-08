import { EmailProvider } from './email.provider';
import { SendGridEmailProvider } from './sendgrid.provider';
import { ResendEmailProvider } from './resend.provider';
import { MockEmailProvider } from './mock.provider';
import { config } from '../../../config/index';

export interface IEmailService {
  sendVerificationEmail(email: string, token: string, firstName: string): Promise<boolean>;
  sendPasswordResetEmail(email: string, token: string, firstName: string): Promise<boolean>;
  sendInvitationEmail(
    email: string,
    orgName: string,
    role: string,
    token: string,
    inviterName: string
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

  async sendVerificationEmail(email: string, token: string, firstName: string): Promise<boolean> {
    const verifyUrl = `${config.corsOrigin}/auth/verify-email?token=${token}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Welcome to Voxera, ${firstName}!</h2>
        <p>Please verify your email address to activate your account and start managing your social channels.</p>
        <p style="margin: 24px 0;">
          <a href="${verifyUrl}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
            Verify Email Address
          </a>
        </p>
        <p style="color: #64748b; font-size: 14px;">This link will expire in 24 hours. If you did not create a Voxera account, please ignore this email.</p>
      </div>
    `;

    return this.provider.sendEmail({
      to: email,
      subject: 'Verify your Voxera account',
      html,
    });
  }

  async sendPasswordResetEmail(email: string, token: string, firstName: string): Promise<boolean> {
    const resetUrl = `${config.corsOrigin}/auth/reset-password?token=${token}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Password Reset Request</h2>
        <p>Hello ${firstName},</p>
        <p>We received a request to reset your password for your Voxera account.</p>
        <p style="margin: 24px 0;">
          <a href="${resetUrl}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
            Reset Password
          </a>
        </p>
        <p style="color: #64748b; font-size: 14px;">This link is single-use and will expire in 1 hour. If you did not request a password reset, your account is still secure and you can ignore this email.</p>
      </div>
    `;

    return this.provider.sendEmail({
      to: email,
      subject: 'Reset your Voxera password',
      html,
    });
  }

  async sendInvitationEmail(
    email: string,
    orgName: string,
    role: string,
    token: string,
    inviterName: string
  ): Promise<boolean> {
    const inviteUrl = `${config.corsOrigin}/invitations/${token}`;
    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto;">
        <h2>Join ${orgName} on Voxera</h2>
        <p>${inviterName} has invited you to collaborate in <strong>${orgName}</strong> as a <strong>${role}</strong>.</p>
        <p style="margin: 24px 0;">
          <a href="${inviteUrl}" style="background-color: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold;">
            Accept Invitation
          </a>
        </p>
        <p style="color: #64748b; font-size: 14px;">This invitation will expire in 7 days.</p>
      </div>
    `;

    return this.provider.sendEmail({
      to: email,
      subject: `You've been invited to join ${orgName} on Voxera`,
      html,
    });
  }
}

export const emailService = new EmailService();
