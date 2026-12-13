/**
 * Test data for the Maestro mobile flows (sign in, compose, approve) in CI.
 *
 *   E2E_SEED_ALLOWED=true E2E_EMAIL=e2e@voxera.test E2E_PASSWORD=... \
 *     pnpm --filter @voxera/api exec tsx src/scripts/seed-e2e.ts
 *
 * Creates (or reuses) a Business organization with one workspace, the test account as its
 * workspace manager, an editor who asks for approval, and a fresh pending approval on every run
 * (the approve flow uses one up). Refuses to run unless E2E_SEED_ALLOWED=true and MongoDB is local.
 */
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { connectMongo, disconnectMongo } from '@voxera/db';
import { UserModel } from '@voxera/db/models/user.model';
import { OrganizationModel } from '@voxera/db/models/organization.model';
import { OrganizationMembershipModel } from '@voxera/db/models/organization-membership.model';
import { WorkspaceModel } from '@voxera/db/models/workspace.model';
import { WorkspaceMembershipModel } from '@voxera/db/models/workspace-membership.model';
import { SubscriptionModel } from '@voxera/db/models/subscription.model';
import { ContentItemModel } from '@voxera/db/models/content-item.model';
import { ApprovalService } from '../modules/approvals/approval.service';

/** Throws unless explicitly allowed and pointed at a local database. */
export function assertE2eSeedAllowed(env: NodeJS.ProcessEnv) {
  if (env.E2E_SEED_ALLOWED !== 'true') throw new Error('Refusing to seed: set E2E_SEED_ALLOWED=true (CI and local only).');
  if (env.NODE_ENV === 'production') throw new Error('Refusing to seed with NODE_ENV=production.');
  let host = '';
  try {
    host = new URL(String(env.MONGODB_URI || '').replace(/^mongodb(\+srv)?:/, 'http:')).hostname;
  } catch {
    throw new Error('Refusing to seed: MONGODB_URI is missing or invalid.');
  }
  if (!['localhost', '127.0.0.1', '::1', 'mongo', 'mongodb'].includes(host)) throw new Error(`Refusing to seed: MongoDB host "${host}" is not local.`);
  if (!env.E2E_EMAIL || !env.E2E_PASSWORD) throw new Error('Set E2E_EMAIL and E2E_PASSWORD for the test account.');
}

async function upsertUser(email: string, firstName: string, password: string) {
  return UserModel.findOneAndUpdate(
    { email },
    {
      $set: { passwordHash: await bcrypt.hash(password, 10), status: 'active', emailVerified: true, onboardingCompleted: true, firstName, lastName: 'E2E' },
      $setOnInsert: { email },
    },
    { upsert: true, returnDocument: 'after' }
  );
}

async function main() {
  assertE2eSeedAllowed(process.env);
  await connectMongo({ uri: process.env.MONGODB_URI!, readPreference: 'primary', maxPoolSize: 5 });
  const manager = await upsertUser(process.env.E2E_EMAIL!.toLowerCase(), 'Mobile', process.env.E2E_PASSWORD!);
  const editor = await upsertUser('e2e-editor@voxera.test', 'Editor', `E2e-${crypto.randomBytes(9).toString('base64url')}9a!`);
  const managerId = String(manager!._id);
  const editorId = String(editor!._id);

  const org = await OrganizationModel.findOneAndUpdate(
    { slug: 'e2e-mobile' },
    { $set: { name: 'E2E Mobile', ownerId: managerId, deletedAt: null }, $setOnInsert: { slug: 'e2e-mobile' } },
    { upsert: true, returnDocument: 'after' }
  );
  const organizationId = String(org!._id);
  const ws = await WorkspaceModel.findOneAndUpdate(
    { organizationId, slug: 'main', deletedAt: null },
    { $set: { name: 'E2E workspace' }, $setOnInsert: { organizationId, slug: 'main', createdBy: managerId } },
    { upsert: true, returnDocument: 'after' }
  );
  const workspaceId = String(ws!._id);
  await SubscriptionModel.findOneAndUpdate(
    { organizationId },
    {
      $set: { planId: 'plan_business', planName: 'Business', status: 'active', currentPeriodStart: new Date(), currentPeriodEnd: new Date(Date.now() + 90 * 86_400_000), deletedAt: null },
      $setOnInsert: { organizationId, provider: 'razorpay', currency: 'INR', countryCode: 'IN', priceMonthly: 0 },
    },
    { upsert: true }
  );
  await OrganizationMembershipModel.updateOne({ organizationId, userId: managerId }, { $set: { orgRole: 'owner', status: 'active' } }, { upsert: true });
  await OrganizationMembershipModel.updateOne({ organizationId, userId: editorId }, { $set: { orgRole: 'member', status: 'active' } }, { upsert: true });
  await WorkspaceMembershipModel.updateOne({ workspaceId, userId: managerId }, { $set: { organizationId, workspaceRole: 'manager' } }, { upsert: true });
  await WorkspaceMembershipModel.updateOne({ workspaceId, userId: editorId }, { $set: { organizationId, workspaceRole: 'editor' } }, { upsert: true });

  const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
  const content = await ContentItemModel.create({
    organizationId,
    workspaceId,
    title: `E2E post ${stamp}`,
    contentType: 'post',
    createdBy: editorId,
    updatedBy: editorId,
    currentVersion: 1,
    metadata: { text: `Launch week post (${stamp})` },
  });
  const { request } = await new ApprovalService().createApprovalRequest(
    editorId,
    { userId: editorId, email: 'e2e-editor@voxera.test', organizationId, workspaceId, orgRole: 'member', workspaceRole: 'editor', permissions: [], requestId: 'seed-e2e' },
    String(content._id),
    {} as never
  );
  console.log(JSON.stringify({ organizationId, workspaceId, approvalRequestId: String(request._id) }));
  await disconnectMongo();
}

if (require.main === module) {
  // Imported services open Redis and queue connections; exit once the data is written.
  main().then(() => process.exit(0)).catch(async (err) => {
    console.error(err instanceof Error ? err.message : err);
    await disconnectMongo().catch(() => undefined);
    process.exit(1);
  });
}
