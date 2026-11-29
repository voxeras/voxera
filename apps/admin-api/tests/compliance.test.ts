import { StaffUserModel } from '@voxera/db/models/staff-user.model';
import { accessReviewCsv, buildAccessReview } from '../src/modules/staff/access-review';
import { collectRenderEvidence } from '../src/scripts/render-evidence';

describe('access review', () => {
  beforeEach(() => jest.restoreAllMocks());

  it('flags missing 2FA, dormant accounts and superadmins, and skips flags for disabled accounts', async () => {
    const now = new Date('2026-11-28T00:00:00Z');
    jest.spyOn(StaffUserModel, 'find').mockReturnValue({
      sort: () => ({
        lean: async () => [
          { email: 'a@voxera.io', name: 'A', roles: ['superadmin'], status: 'active', totpEnabled: true, lastLoginAt: new Date('2026-11-20'), createdAt: new Date('2026-01-01') },
          { email: 'b@voxera.io', name: 'B', roles: ['engineer'], status: 'active', totpEnabled: false, lastLoginAt: new Date('2026-07-01'), createdAt: new Date('2026-01-01') },
          { email: 'c@voxera.io', name: '=cmd', roles: ['sales'], status: 'disabled', totpEnabled: false, lastLoginAt: null, createdAt: new Date('2026-01-01') },
        ],
      }),
    } as never);
    const review = await buildAccessReview(now);
    expect(review.summary).toEqual({ accounts: 3, active: 2, superadmins: 1, withoutTwoFactor: 1, dormant: 1 });
    expect(review.rows.map((r) => r.flags)).toEqual(['superadmin', 'no 2FA; dormant 90+ days', '']);
    // A name starting with "=" must not run as a spreadsheet formula.
    expect(accessReviewCsv(review.rows)).toContain(`"'=cmd"`);
  });
});

describe('Render evidence', () => {
  it('keeps deploys from the month and env var names only', async () => {
    const json = (b: unknown) => ({ ok: true, status: 200, json: async () => b });
    const fetch = jest.fn(async (url: string) => {
      if (url.includes('/owners')) return json([{ owner: { id: 'o', name: 'Voxera', email: 'ops@voxera.io', type: 'team' } }]);
      if (url.endsWith('/services?limit=100')) return json([{ service: { id: 's1', name: 'voxera-api', type: 'web_service', branch: 'main', autoDeploy: 'yes' } }]);
      if (url.includes('/deploys')) {
        return json([
          { deploy: { id: 'd1', status: 'live', trigger: 'new_commit', commit: { id: 'abc', message: 'Fix bug\n\nlong body' }, createdAt: '2026-11-10T10:00:00Z' } },
          { deploy: { id: 'd0', status: 'live', createdAt: '2026-10-30T10:00:00Z' } },
        ]);
      }
      if (url.includes('/env-vars')) return json([{ envVar: { key: 'MONGODB_URI', value: 'mongodb+srv://secret' } }, { envVar: { key: 'API_URL', value: 'x' } }]);
      return json([]);
    });
    const ev = await collectRenderEvidence('tok', '2026-11', fetch as never);
    expect(ev.services[0]!.deploys.map((d) => d.id)).toEqual(['d1']);
    expect(ev.services[0]!.deploys[0]!.commit).toEqual({ id: 'abc', message: 'Fix bug' });
    expect(ev.services[0]!.envVarNames).toEqual(['API_URL', 'MONGODB_URI']);
    expect(JSON.stringify(ev)).not.toContain('secret');
  });
});
