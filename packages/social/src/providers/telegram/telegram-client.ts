import { ProviderRequestError, readJson } from '../../core/provider-http';

export class TelegramClient {
  constructor(private readonly botToken: string) {}

  async call(method: string, body?: Record<string, unknown>) {
    const response = await fetch(`https://api.telegram.org/bot${this.botToken}/${method}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    });
    const data = await readJson(response);
    if (!response.ok || data.ok === false) {
      throw new ProviderRequestError(data.description || response.statusText, response.status || 502, data);
    }
    return data.result;
  }
}
