import crypto from 'crypto';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { SocialProviderCredentialModel } from '@voxera/db/models/social-provider-credential.model';
import { SocialAccountConnectionModel } from '@voxera/db/models/social-account-connection.model';
import { SocialConversationModel } from '@voxera/db/models/social-conversation.model';
import { SocialMessageModel } from '@voxera/db/models/social-message.model';
import { PlatformDataRequestModel } from '@voxera/db/models/platform-data-request.model';
import { ReviewModel } from '@voxera/db/models/review.model';
import { logger } from '../../common/utils/logger';
import type { SocialProviderType } from '@voxera/types';

const META_PROVIDERS = ['facebook', 'instagram', 'meta'];

/** Every Meta app secret we might be signed with (Facebook Login and Instagram Login can be separate apps). */
export function metaAppSecrets(env: NodeJS.ProcessEnv = process.env): string[] {
  return [...new Set([env.META_CLIENT_SECRET, env.FACEBOOK_CLIENT_SECRET, env.INSTAGRAM_CLIENT_SECRET, env.INSTAGRAM_APP_SECRET].filter((s): s is string => !!s))];
}

/** Accounts tied to a Meta app-scoped user id: the person who connected them, or the IG account itself. */
async function accountsFor(providerUserId: string) {
  return SocialProviderAccountModel.find({
    provider: { $in: META_PROVIDERS as SocialProviderType[] },
    deletedAt: null,
    $or: [{ 'metadata.connectedByUserId': providerUserId }, { providerAccountId: providerUserId }, { 'metadata.instagramId': providerUserId }],
  });
}

export class MetaComplianceService {
  /**
   * Someone removed Voxera in their Facebook or Instagram settings: stop acting for
   * them by deleting the tokens and disconnecting their accounts. Content stays.
   */
  async deauthorize(providerUserId: string) {
    const accounts = await accountsFor(providerUserId);
    const ids = accounts.map((a) => String(a._id));
    if (ids.length) {
      await SocialProviderCredentialModel.deleteMany({ socialProviderAccountId: { $in: ids } });
      await SocialProviderAccountModel.updateMany({ _id: { $in: ids } }, { status: 'disconnected', disconnectedAt: new Date() });
    }
    return this.record('deauthorize', providerUserId, ids.length);
  }

  /**
   * Meta data-deletion request: remove everything we got from Meta for this person:
   * tokens, workspace links, inbox conversations and messages, and the account's
   * profile details. Posts the customer wrote in Voxera are their own content and stay.
   */
  async deleteData(providerUserId: string) {
    const accounts = await accountsFor(providerUserId);
    const ids = accounts.map((a) => String(a._id));
    if (ids.length) {
      const conversations = await SocialConversationModel.find({ socialProviderAccountId: { $in: ids } }).select('_id').lean();
      const conversationIds = conversations.map((c) => String(c._id));
      await Promise.all([
        SocialProviderCredentialModel.deleteMany({ socialProviderAccountId: { $in: ids } }),
        SocialAccountConnectionModel.deleteMany({ socialProviderAccountId: { $in: ids } }),
        // Facebook recommendations synced into Reviews are Meta data too.
        ReviewModel.deleteMany({ socialProviderAccountId: { $in: ids } }),
        conversationIds.length ? SocialMessageModel.deleteMany({ conversationId: { $in: conversationIds } }) : Promise.resolve(),
      ]);
      await SocialConversationModel.deleteMany({ socialProviderAccountId: { $in: ids } });
      // Keep a tombstone (the unique provider index needs it) but drop everything identifying.
      await SocialProviderAccountModel.updateMany(
        { _id: { $in: ids } },
        {
          status: 'disconnected',
          disconnectedAt: new Date(),
          deletedAt: new Date(),
          username: 'deleted',
          displayName: 'Deleted at owner request',
          profilePictureUrl: null,
          profileUrl: null,
          metadata: { deletedByPlatformRequest: true },
          capabilities: {},
        }
      );
    }
    return this.record('deletion', providerUserId, ids.length);
  }

  async status(confirmationCode: string) {
    return PlatformDataRequestModel.findOne({ confirmationCode }).select('kind status createdAt completedAt -_id').lean();
  }

  private async record(kind: 'deletion' | 'deauthorize', providerUserId: string, accountsAffected: number) {
    const confirmationCode = crypto.randomBytes(9).toString('base64url');
    const request = await PlatformDataRequestModel.create({
      confirmationCode,
      platform: 'meta',
      kind,
      providerUserId,
      accountsAffected,
      status: accountsAffected ? 'completed' : 'no_data',
      completedAt: new Date(),
    });
    logger.info({ kind, accountsAffected, confirmationCode }, 'Processed Meta platform data request');
    return request;
  }
}

export const metaComplianceService = new MetaComplianceService();
