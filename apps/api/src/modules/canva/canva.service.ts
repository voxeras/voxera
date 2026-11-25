import { config, canvaReady } from '../../config/index';
import { OauthConnectionModel } from '../../database/models/oauth-connection.model';
import { encryptionService } from '../../common/services/encryption.service';
import { BadRequestError } from '../../common/errors/bad-request-error';
import { mediaService } from '../media/media.service';
import type { TenantContext } from '@voxera/types';
import type { EncryptedField } from '@voxera/types';

export class CanvaService {
  status(organizationId: string, workspaceId: string) {
    return this.statusAsync(organizationId, workspaceId);
  }

  async statusAsync(organizationId: string, workspaceId: string) {
    const connected = await OauthConnectionModel.findOne({
      organizationId,
      workspaceId,
      provider: 'canva',
      deletedAt: null,
    });
    return {
      available: canvaReady(),
      connected: Boolean(connected),
      note: canvaReady()
        ? connected
          ? null
          : 'Connect Canva to import an export URL into the media library.'
        : 'Canva import stays hidden until CANVA_CLIENT_ID and CANVA_CLIENT_SECRET are set. The marketplace webhook is a separate destination.',
    };
  }

  connectUrl(organizationId: string, workspaceId: string, userId: string) {
    if (!canvaReady()) throw new BadRequestError('Canva Connect is not configured.');
    const state = Buffer.from(JSON.stringify({ organizationId, workspaceId, userId })).toString('base64url');
    const redirect = `${process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000'}/api/v1/canva/callback`;
    const url = new URL('https://www.canva.com/api/oauth/authorize');
    url.searchParams.set('client_id', config.canva.clientId || '');
    url.searchParams.set('redirect_uri', redirect);
    url.searchParams.set('response_type', 'code');
    url.searchParams.set('scope', 'design:meta:read design:content:read');
    url.searchParams.set('state', state);
    return { authorizationUrl: url.toString() };
  }

  async callback(code: string, state: string) {
    if (!canvaReady()) throw new BadRequestError('Canva Connect is not configured.');
    const parsed = JSON.parse(Buffer.from(state, 'base64url').toString()) as {
      organizationId: string;
      workspaceId: string;
      userId: string;
    };
    const response = await fetch('https://api.canva.com/rest/v1/oauth/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code,
        redirect_uri: `${process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000'}/api/v1/canva/callback`,
        client_id: config.canva.clientId || '',
        client_secret: config.canva.clientSecret || '',
      }),
    });
    const body = (await response.json().catch(() => ({}))) as {
      access_token?: string;
      error_description?: string;
      token_type?: string;
    };
    if (!response.ok || !body.access_token) {
      throw new BadRequestError(body.error_description || 'Canva did not accept this connection.');
    }
    const encrypted = JSON.stringify(encryptionService.encrypt(JSON.stringify(body)));
    await OauthConnectionModel.findOneAndUpdate(
      { organizationId: parsed.organizationId, workspaceId: parsed.workspaceId, provider: 'canva' },
      {
        $set: {
          credentialsEncrypted: encrypted,
          createdBy: parsed.userId,
          deletedAt: null,
          metadata: { tokenType: body.token_type || 'Bearer' },
        },
      },
      { upsert: true }
    );
    return { redirect: `${config.appUrl}/media?canva=connected` };
  }

  async importExport(
    organizationId: string,
    workspaceId: string,
    userId: string,
    tenantContext: TenantContext,
    exportUrl: string
  ) {
    const connection = await OauthConnectionModel.findOne({
      organizationId,
      workspaceId,
      provider: 'canva',
      deletedAt: null,
    });
    if (!connection) throw new BadRequestError('Connect Canva first.');
    let parsed: URL;
    try {
      parsed = new URL(exportUrl);
    } catch {
      throw new BadRequestError('Paste a Canva export URL.');
    }
    if (parsed.protocol !== 'https:') throw new BadRequestError('The export URL must start with https://');
    const stored = JSON.parse(encryptionService.decrypt(JSON.parse(connection.credentialsEncrypted) as EncryptedField));
    const response = await fetch(parsed.toString(), {
      headers: stored.access_token ? { Authorization: `Bearer ${stored.access_token}` } : {},
    });
    if (!response.ok) throw new BadRequestError('Canva did not return that export.');
    const buffer = Buffer.from(await response.arrayBuffer());
    const mimeType = response.headers.get('content-type') || 'image/png';
    const filename = parsed.pathname.split('/').pop() || 'canva-export.png';
    const asset = await mediaService.createAssetFromBuffer(userId, tenantContext, {
      filename,
      mimeType,
      body: buffer,
    });
    return { id: asset._id.toString(), originalFilename: asset.originalFilename };
  }
}

export const canvaService = new CanvaService();
