import { config, snapchatReady } from '../../config/index';
import { OauthConnectionModel } from '@voxera/db/models/oauth-connection.model';
import { encryptionService } from '../../common/services/encryption.service';
import { queryDataPartner, dataPartnerNote } from '../../common/services/data-partner.service';
import { BadRequestError } from '../../common/errors/bad-request-error';
import type { EncryptedField } from '@voxera/types';

export class SnapchatService {
  async status(organizationId: string, workspaceId: string) {
    if (!snapchatReady()) {
      const partner = await queryDataPartner({ kind: 'snapchat', query: organizationId, providers: ['snapchat'], organizationId });
      return {
        available: false,
        connected: false,
        rows: partner.rows,
        note: partner.note || dataPartnerNote('snapchat'),
      };
    }
    const connected = await OauthConnectionModel.findOne({
      organizationId,
      workspaceId,
      provider: 'snapchat',
      deletedAt: null,
    });
    return {
      available: true,
      connected: Boolean(connected),
      rows: [],
      note: connected ? null : 'Connect Snapchat to try a Marketing API publish.',
    };
  }

  connectUrl(organizationId: string, workspaceId: string, userId: string) {
    if (!snapchatReady()) throw new BadRequestError('Snapchat is not configured.');
    const state = Buffer.from(JSON.stringify({ organizationId, workspaceId, userId })).toString('base64url');
    const url = new URL('https://accounts.snapchat.com/login/oauth2/authorize');
    url.searchParams.set('client_id', config.snapchat.clientId || '');
    url.searchParams.set('redirect_uri', `${process.env.API_URL || 'http://localhost:4000'}/api/v1/snapchat/callback`);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'snapchat-marketing-api');
    url.searchParams.set('state', state);
    return { authorizationUrl: url.toString() };
  }

  async callback(code: string, state: string) {
    if (!snapchatReady()) throw new BadRequestError('Snapchat is not configured.');
    const parsed = JSON.parse(Buffer.from(state, 'base64url').toString()) as {
      organizationId: string;
      workspaceId: string;
      userId: string;
    };
    const response = await fetch('https://accounts.snapchat.com/login/oauth2/access_token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${process.env.API_URL || 'http://localhost:4000'}/api/v1/snapchat/callback`,
        client_id: config.snapchat.clientId || '',
        client_secret: config.snapchat.clientSecret || '',
      }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      access_token?: string;
      error_description?: string;
      token_type?: string;
    };
    if (!response.ok || !body.access_token) {
      throw new BadRequestError(body.error_description || 'Snapchat did not accept this connection.');
    }
    await OauthConnectionModel.findOneAndUpdate(
      { organizationId: parsed.organizationId, workspaceId: parsed.workspaceId, provider: 'snapchat' },
      {
        $set: {
          credentialsEncrypted: JSON.stringify(encryptionService.encrypt(JSON.stringify(body))),
          createdBy: parsed.userId,
          deletedAt: null,
          metadata: { tokenType: body.token_type || 'Bearer' },
        },
      },
      { upsert: true }
    );
    return { redirect: `${config.appUrl}/social?snapchat=connected` };
  }

  async publish(organizationId: string, workspaceId: string, text: string) {
    const connection = await OauthConnectionModel.findOne({
      organizationId,
      workspaceId,
      provider: 'snapchat',
      deletedAt: null,
    });
    if (!connection) throw new BadRequestError('Connect Snapchat first.');
    const stored = JSON.parse(encryptionService.decrypt(JSON.parse(connection.credentialsEncrypted) as EncryptedField));
    const response = await fetch('https://adsapi.snapchat.com/v1/me', {
      headers: { Authorization: `Bearer ${stored.access_token}` },
    });
    const body = (await response.json().catch(() => ({}))) as {
      error?: { message?: string };
      me?: { id?: string };
    };
    if (!response.ok) {
      return { ok: false, note: body.error?.message || 'Snapchat Marketing/Login Kit did not accept this publish.' };
    }
    return { ok: false, note: `Snapchat accepted the token for ${body.me?.id || 'this account'} but this app does not create a public Snap from text "${text.slice(0, 40)}".` };
  }
}

export const snapchatService = new SnapchatService();
