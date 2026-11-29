/**
 * Create a staff account. The only way to make the first superadmin.
 *
 *   pnpm --filter @voxera/admin-api staff:create -- --email you@company.com --name "You" --roles superadmin
 *
 * The password is read from STAFF_PASSWORD or prompted for, never taken as an argument
 * (arguments end up in shell history).
 */
import readline from 'readline';
import { connectMongo, disconnectMongo } from '@voxera/db';
import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { STAFF_ROLES, hashStaffPassword, type StaffRole } from '@voxera/staff-auth';

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

async function promptHidden(question: string): Promise<string> {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
  const out = rl as unknown as { _writeToOutput: (s: string) => void; output: NodeJS.WriteStream };
  out._writeToOutput = (s: string) => {
    if (s.includes(question)) out.output.write(s);
  };
  return new Promise((resolve) =>
    rl.question(question, (answer) => {
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    })
  );
}

async function main() {
  const email = arg('email');
  const name = arg('name');
  const roles = (arg('roles') || '').split(',').filter(Boolean) as StaffRole[];
  if (!email || !name || roles.length === 0) {
    throw new Error('Usage: staff:create --email <email> --name <name> --roles superadmin,engineer');
  }
  const bad = roles.filter((r) => !STAFF_ROLES.includes(r));
  if (bad.length) throw new Error(`Unknown roles: ${bad.join(', ')}. Valid: ${STAFF_ROLES.join(', ')}`);
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is not set');

  const password = process.env.STAFF_PASSWORD || (await promptHidden('Password (12+ characters): '));
  const passwordHash = await hashStaffPassword(password);

  await connectMongo({ uri: process.env.MONGODB_URI, autoIndex: true });
  if (await StaffUserModel.exists({ email: email.toLowerCase() })) throw new Error(`${email} already exists`);
  await StaffUserModel.create({ email, name, roles, passwordHash });
  console.log(`Created ${email} with roles ${roles.join(', ')}. They'll set up 2FA at first sign-in.`);
  await disconnectMongo();
}

main().catch(async (err) => {
  console.error(err instanceof Error ? err.message : err);
  await disconnectMongo().catch(() => undefined);
  process.exit(1);
});
