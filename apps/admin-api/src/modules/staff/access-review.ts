import { StaffUserModel } from '@voxera/db/models/staff-user.model';

/** Accounts that haven't signed in for this long are flagged as dormant. */
export const DORMANT_DAYS = 90;

export interface AccessReviewRow {
  email: string;
  name: string;
  roles: string;
  status: string;
  twoFactor: 'on' | 'off';
  lastLoginAt: string;
  createdAt: string;
  flags: string;
}

/**
 * Quarterly access review (SOC 2): every staff account, its roles, 2FA and last sign-in,
 * with flags for what a reviewer should act on.
 */
export async function buildAccessReview(now = new Date()) {
  const users = await StaffUserModel.find().sort({ email: 1 }).lean();
  const rows: AccessReviewRow[] = users.map((u) => {
    const flags: string[] = [];
    const active = u.status === 'active';
    if (active && !u.totpEnabled) flags.push('no 2FA');
    const last = u.lastLoginAt ? new Date(u.lastLoginAt) : null;
    if (active && (!last || now.getTime() - last.getTime() > DORMANT_DAYS * 86_400_000)) flags.push(last ? `dormant ${DORMANT_DAYS}+ days` : 'never signed in');
    if (u.roles.includes('superadmin')) flags.push('superadmin');
    if (u.lockedUntil && new Date(u.lockedUntil) > now) flags.push('locked');
    return {
      email: u.email,
      name: u.name,
      roles: u.roles.join(' '),
      status: u.status,
      twoFactor: u.totpEnabled ? 'on' : 'off',
      lastLoginAt: last ? last.toISOString() : '',
      createdAt: new Date(u.createdAt).toISOString(),
      flags: flags.join('; '),
    };
  });
  const active = rows.filter((r) => r.status === 'active');
  return {
    generatedAt: now.toISOString(),
    summary: {
      accounts: rows.length,
      active: active.length,
      superadmins: active.filter((r) => r.roles.split(' ').includes('superadmin')).length,
      withoutTwoFactor: active.filter((r) => r.twoFactor === 'off').length,
      dormant: active.filter((r) => /dormant|never/.test(r.flags)).length,
    },
    rows,
  };
}

const csvCell = (v: string) => (/[",\n]/.test(v) || /^[=+\-@]/.test(v) ? `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"` : v);

export function accessReviewCsv(rows: AccessReviewRow[]) {
  const head: Array<keyof AccessReviewRow> = ['email', 'name', 'roles', 'status', 'twoFactor', 'lastLoginAt', 'createdAt', 'flags'];
  return [head.join(','), ...rows.map((r) => head.map((h) => csvCell(String(r[h] ?? ''))).join(','))].join('\n') + '\n';
}
