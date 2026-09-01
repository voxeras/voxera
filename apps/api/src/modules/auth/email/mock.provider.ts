import { EmailProvider, SendEmailOptions } from './email.provider';

export class MockEmailProvider implements EmailProvider {
  public sentEmails: SendEmailOptions[] = [];

  async sendEmail(options: SendEmailOptions): Promise<boolean> {
    this.sentEmails.push(options);
    return true;
  }

  clear(): void {
    this.sentEmails = [];
  }

  getLastEmail(): SendEmailOptions | undefined {
    return this.sentEmails[this.sentEmails.length - 1];
  }
}
