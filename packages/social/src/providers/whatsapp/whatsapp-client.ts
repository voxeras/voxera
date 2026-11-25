import { providerRequest } from '../../core/provider-http';

const GRAPH = 'https://graph.facebook.com/v21.0';

export class WhatsAppClient {
  constructor(private readonly accessToken: string, private readonly phoneNumberId: string) {}

  sendText(to: string, body: string) {
    return providerRequest(`${GRAPH}/${this.phoneNumberId}/messages`, this.accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'text',
        text: { body },
      }),
    });
  }

  sendTemplate(to: string, name: string, language: string) {
    return providerRequest(`${GRAPH}/${this.phoneNumberId}/messages`, this.accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to,
        type: 'template',
        template: { name, language: { code: language } },
      }),
    });
  }

  templates(wabaId: string) {
    return providerRequest(`${GRAPH}/${wabaId}/message_templates?limit=50`, this.accessToken);
  }
}
