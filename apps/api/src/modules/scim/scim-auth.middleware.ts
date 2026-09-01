import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { ScimProvisioningTokenModel } from '../../database/models/scim-provisioning-token.model';
import { UnauthorizedError } from '../../common/errors';

export async function authenticateScim(req: Request, _res: Response, next: NextFunction): Promise<void> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return next(new UnauthorizedError('SCIM Bearer token required'));
  }

  const rawToken = authHeader.split(' ')[1];
  if (!rawToken) {
    return next(new UnauthorizedError('Invalid SCIM Bearer token'));
  }

  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

  const tokenDoc = await ScimProvisioningTokenModel.findOne({
    tokenHash,
    status: 'active',
  });

  if (!tokenDoc) {
    return next(new UnauthorizedError('Invalid or revoked SCIM token'));
  }

  if (tokenDoc.expiresAt && tokenDoc.expiresAt.getTime() < Date.now()) {
    tokenDoc.status = 'expired';
    await tokenDoc.save();
    return next(new UnauthorizedError('SCIM token has expired'));
  }

  // Update last used timestamp
  tokenDoc.lastUsedAt = new Date();
  await tokenDoc.save();

  // Attach organization context
  req.tenantContext = {
    organizationId: tokenDoc.organizationId,
    workspaceId: null,
    userId: tokenDoc.createdBy,
    email: 'scim-service@voxera.internal',
    orgRole: 'admin',
    workspaceRole: null,
    permissions: ['*:*'],
    requestId: (req as any).id || crypto.randomUUID(),
  };

  next();
}
