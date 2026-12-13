import { Router, Request, Response } from 'express';
import crypto from 'crypto';
import { authenticate } from '../auth/middleware/authenticate';
import { resolveTenantContext } from '../../common/middleware/tenant-context';
import { requirePermission } from '../../common/middleware/rbac';
import { validate } from '../../common/middleware/validate';
import { createScimTokenSchema } from '@voxera/validation';
import { ScimProvisioningTokenModel } from '@voxera/db/models/scim-provisioning-token.model';
import { NotFoundError } from '../../common/errors';
import { requirePlanFeature } from '../billing/require-plan';

const router: Router = Router();

router.use(authenticate);
router.use(resolveTenantContext({ requireOrg: true }));
router.use(requirePlanFeature('enterprise'));

/**
 * GET /api/v1/enterprise/scim/tokens — list tokens (without secret)
 */
router.get('/tokens', requirePermission('enterprise:manage'), async (req: Request, res: Response) => {
  const orgId = req.tenantContext!.organizationId;
  const tokens = await ScimProvisioningTokenModel.find(
    { organizationId: orgId },
    { tokenHash: 0 }
  );
  res.status(200).json({ success: true, data: tokens });
});

/**
 * POST /api/v1/enterprise/scim/tokens — generate a new token (returned once)
 */
router.post(
  '/tokens',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  validate(createScimTokenSchema, 'body'),
  async (req: Request, res: Response) => {
    const orgId = req.tenantContext!.organizationId;
    const userId = req.user!.id;
    const { name, expiresInDays } = req.body;

    const rawToken = `scim_live_${crypto.randomBytes(32).toString('hex')}`;
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

    const expiresAt = expiresInDays
      ? new Date(Date.now() + expiresInDays * 86400 * 1000)
      : undefined;

    const tokenDoc = await ScimProvisioningTokenModel.create({
      organizationId: orgId,
      tokenHash,
      name,
      status: 'active',
      createdBy: userId,
      expiresAt,
    });

    res.status(201).json({
      success: true,
      data: {
        id: tokenDoc._id.toString(),
        name: tokenDoc.name,
        token: rawToken, // Displayed once
        expiresAt: tokenDoc.expiresAt,
        scimBaseUrl: `${req.protocol}://${req.get('host')}/scim/v2`,
      },
    });
  }
);

/**
 * DELETE /api/v1/enterprise/scim/tokens/:tokenId — revoke token
 */
router.delete(
  '/tokens/:tokenId',
  requirePlanFeature('enterprise', { write: true }),
  requirePermission('enterprise:manage'),
  async (req: Request, res: Response) => {
    const orgId = req.tenantContext!.organizationId;
    const { tokenId } = req.params;

    const token = await ScimProvisioningTokenModel.findOneAndUpdate(
      { _id: tokenId, organizationId: orgId },
      { status: 'revoked' },
      { returnDocument: 'after' }
    );

    if (!token) {
      throw new NotFoundError('Token not found');
    }

    res.status(200).json({ success: true, data: { status: 'revoked' } });
  }
);

export default router;
