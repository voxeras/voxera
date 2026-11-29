import { VendorConfigModel } from '@voxera/db/models/vendor-config.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { scoreVendor, vendorDefinition, allowanceFor } from '@voxera/constants';
import { encryptVendorKeys } from '@voxera/db';
import {
  assertVendorAvailable,
  insideWindow,
  noteVendorResult,
  pickVendor,
  recordVendorUsage,
  resetVendorState,
  setVendorDbReadyForTests,
  vendorKeys,
  vendorState,
} from '../src/common/vendors';
import { applyDueSchedules } from '../src/common/vendors/maintenance';
import * as orgLimit from '../src/common/middleware/org-rate-limit';
import { xPostUnits } from '../src/modules/publishing/publishing.service';

const lean = <T>(v: T) => ({ lean: async () => v, select: () => ({ lean: async () => v }) });
const cfg = (over: Record<string, unknown>) => ({
  vendorId: 'x',
  enabled: true,
  priority: 100,
  rollout: { mode: 'all', plans: [], organizationIds: [] },
  window: { enabled: false, start: '00:00', end: '23:59', timezone: 'UTC' },
  keysEncrypted: null,
  monthlyBudgetUsd: null,
  hardCap: false,
  unitCostsUsd: {},
  ...over,
});

beforeEach(() => {
  jest.restoreAllMocks();
  resetVendorState();
  setVendorDbReadyForTests(true);
  jest.spyOn(VendorUsageModel, 'aggregate').mockResolvedValue([] as never);
  jest.spyOn(VendorUsageModel, 'find').mockReturnValue(lean([]) as never);
  jest.spyOn(orgLimit, 'planFor').mockResolvedValue('business');
});

describe('vendor on/off rules', () => {
  it('keeps built-in vendors on until an admin saves settings, and planned ones off', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([]) as never);
    expect(await vendorState('x')).toEqual({ active: true });
    expect(await vendorState('sprinto')).toEqual({ active: false, reason: 'not_integrated' });
  });

  it('honours off, rollout lists, plans and the daily window', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(
      lean([
        cfg({ vendorId: 'x', enabled: false }),
        cfg({ vendorId: 'yelp', rollout: { mode: 'orgs', plans: [], organizationIds: ['org1'] } }),
        cfg({ vendorId: 'trustpilot', rollout: { mode: 'plans', plans: ['enterprise'], organizationIds: [] } }),
        cfg({ vendorId: 'firebase', window: { enabled: true, start: '22:00', end: '06:00', timezone: 'UTC' } }),
      ]) as never
    );
    expect(await vendorState('x')).toEqual({ active: false, reason: 'off' });
    expect(await vendorState('yelp', { organizationId: 'org1' })).toEqual({ active: true });
    expect(await vendorState('yelp', { organizationId: 'org2' })).toEqual({ active: false, reason: 'not_in_rollout' });
    expect(await vendorState('trustpilot', { organizationId: 'org1' })).toEqual({ active: false, reason: 'not_in_rollout' });
    expect(await vendorState('firebase', {}, new Date('2026-11-28T23:30:00Z'))).toEqual({ active: true });
    expect(await vendorState('firebase', {}, new Date('2026-11-28T12:00:00Z'))).toEqual({ active: false, reason: 'outside_window' });
  });

  it('pauses a vendor at its hard budget cap', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([cfg({ monthlyBudgetUsd: 100, hardCap: true })]) as never);
    (VendorUsageModel.aggregate as jest.Mock).mockResolvedValue([{ usd: 100.5 }]);
    expect(await vendorState('x')).toEqual({ active: false, reason: 'budget' });
  });

  it('opens the circuit breaker after 5 failures in a row', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([]) as never);
    for (let i = 0; i < 5; i++) noteVendorResult('yelp', false);
    expect(await vendorState('yelp')).toEqual({ active: false, reason: 'failing' });
  });

  it('picks the first active vendor in a category and falls back to the next', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([cfg({ vendorId: 'trustpilot', priority: 1, enabled: false }), cfg({ vendorId: 'yelp', priority: 2 })]) as never);
    expect(await pickVendor('reviews')).toBe('yelp');
  });

  it('handles windows that cross midnight', () => {
    const w = { enabled: true, start: '22:00', end: '06:00', timezone: 'Asia/Kolkata' };
    expect(insideWindow(w as never, new Date('2026-11-28T17:00:00Z'))).toBe(true); // 22:30 IST
    expect(insideWindow(w as never, new Date('2026-11-28T06:00:00Z'))).toBe(false); // 11:30 IST
  });
});

describe('keys, usage and allowances', () => {
  it('uses keys saved in the console first, then environment variables', async () => {
    process.env.DATA_PARTNER_URL = 'https://env.example';
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([cfg({ vendorId: 'data_partner', keysEncrypted: encryptVendorKeys({ key: 'console-key' }) })]) as never);
    expect(await vendorKeys('data_partner')).toEqual({ url: 'https://env.example', key: 'console-key' });
  });

  it('prices usage with the admin override and adds it to today', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([cfg({ unitCostsUsd: { post_with_link: 0.25 } })]) as never);
    const update = jest.spyOn(VendorUsageModel, 'updateOne').mockResolvedValue({} as never);
    await recordVendorUsage('x', 'org1', { units: { post: 2, post_with_link: 1 }, ok: true, latencyMs: 300 }, new Date('2026-11-28T10:00:00Z'));
    const [filter, update1] = update.mock.calls[0] as any;
    expect(filter).toEqual({ vendorId: 'x', organizationId: 'org1', day: '2026-11-28' });
    expect(update1.$inc).toMatchObject({ 'units.post': 2, 'units.post_with_link': 1, calls: 1, latencyMsTotal: 300, costUsd: 0.28 });
  });

  it('blocks X posts past the plan allowance, counting link posts as posts', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([]) as never);
    (VendorUsageModel.find as jest.Mock).mockReturnValue(lean([{ units: { post: 1000, post_with_link: 499 } }]));
    await expect(assertVendorAvailable('x', 'org1', { post_with_link: 1 })).resolves.toBeUndefined();
    await expect(assertVendorAvailable('x', 'org1', { post: 2 })).rejects.toMatchObject({ code: 'plan_limit' });
    (orgLimit.planFor as jest.Mock).mockResolvedValue('free');
    await expect(assertVendorAvailable('x', 'org1', { post: 1 })).rejects.toThrow(/doesn’t include X API posts/);
  });

  it('bills each X thread post, more when it has a link', () => {
    expect(xPostUnits({ text: 'Launch! https://voxera.io' }, [{ text: 'More' }, { text: 'Docs https://x.co/a' }])).toEqual({ post_with_link: 2, post: 1 });
    expect(allowanceFor('x', 'post_with_link', 'pro')).toEqual({ key: 'posts', limit: 300 });
  });
});

describe('schedules and scores', () => {
  it('switches a vendor on when its time comes, once', async () => {
    const schedule = { action: 'on', at: new Date('2026-11-28T09:00:00Z'), note: 'Contract starts', doneAt: null };
    const doc: any = { vendorId: 'yelp', enabled: false, schedules: [schedule], markModified: jest.fn(), save: jest.fn() };
    jest.spyOn(VendorConfigModel, 'find').mockResolvedValue([doc] as never);
    const res = await applyDueSchedules(new Date('2026-11-28T09:00:30Z'));
    expect(res).toEqual({ applied: 1 });
    expect(doc.enabled).toBe(true);
    expect(schedule.doneAt).toEqual(new Date('2026-11-28T09:00:30Z'));
  });

  it('skips a scheduled switch-on of a paid vendor that nobody approved', async () => {
    const unapproved = { action: 'on', at: new Date('2026-11-28T09:00:00Z'), note: '', requiresApproval: true, approvedBy: null, doneAt: null, outcome: null };
    const doc: any = { vendorId: 'yelp', enabled: false, schedules: [unapproved], markModified: jest.fn(), save: jest.fn() };
    jest.spyOn(VendorConfigModel, 'find').mockResolvedValue([doc] as never);
    expect(await applyDueSchedules(new Date('2026-11-28T09:01:00Z'))).toEqual({ applied: 0 });
    expect(doc.enabled).toBe(false);
    expect(unapproved.outcome).toBe('not_approved');
  });

  it('scores reliability, quality and results per dollar', () => {
    const def = vendorDefinition('data_partner')!;
    const s = scoreVendor(def, { calls: 100, errors: 2, latencyMsTotal: 50_000, units: { result: 1000 }, outcomes: { mention_used: 100, mention_irrelevant: 100 }, costUsd: 10 })!;
    // 98% success and fast → 98; 10% irrelevant → 80; 10 useful per $ against a 20/$ target → 50.
    expect(s).toMatchObject({ reliability: 98, quality: 80, value: 50, score: Math.round(98 * 0.3 + 80 * 0.3 + 50 * 0.4) });
    expect(scoreVendor(def, { calls: 0, errors: 0, latencyMsTotal: 0, units: {}, outcomes: {}, costUsd: 0 })).toBeNull();
  });
});

afterAll(() => setVendorDbReadyForTests(null));
