import { VendorConfigModel } from '@voxera/db/models/vendor-config.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { VendorReportedUsageModel } from '@voxera/db/models/vendor-reported-usage.model';
import { ListeningMatchModel } from '@voxera/db/models/listening-match.model';
import { encryptVendorKeys } from '@voxera/db';
import * as orgLimit from '../src/common/middleware/org-rate-limit';
import { meteredXRead, pullVendorUsage, resetVendorState, setVendorDbReadyForTests, USAGE_PULLERS, usageGapPercent } from '../src/common/vendors';
import { ListeningService } from '../src/modules/listening/listening.service';

const lean = <T>(v: T) => ({ lean: async () => v, select: () => ({ lean: async () => v }) });
const res = (body: unknown, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });

beforeEach(() => {
  jest.restoreAllMocks();
  resetVendorState();
  setVendorDbReadyForTests(true);
  jest.spyOn(VendorUsageModel, 'updateOne').mockResolvedValue({} as never);
  jest.spyOn(VendorUsageModel, 'aggregate').mockResolvedValue([] as never);
  jest.spyOn(orgLimit, 'addonsFor').mockResolvedValue([]);
  jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([]) as never);
});
afterAll(() => setVendorDbReadyForTests(null));

describe('X read metering', () => {
  it('counts each post returned as a read', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([]) as never);
    jest.spyOn(VendorUsageModel, 'find').mockReturnValue(lean([]) as never);
    jest.spyOn(orgLimit, 'planFor').mockResolvedValue('business');
    const out = await meteredXRead('org1', async () => ({ items: [1, 2, 3] }), (r) => r.items.length);
    expect(out.items).toHaveLength(3);
    expect((VendorUsageModel.updateOne as jest.Mock).mock.calls[0][1].$inc).toMatchObject({ 'units.read': 3 });
  });

  it('stops reads past the plan allowance, before calling X', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([]) as never);
    jest.spyOn(VendorUsageModel, 'find').mockReturnValue(lean([{ units: { read: 10000 } }]) as never);
    jest.spyOn(orgLimit, 'planFor').mockResolvedValue('business');
    const call = jest.fn();
    await expect(meteredXRead('org1', call, () => 0)).rejects.toThrow(/10,000 X API reads/);
    expect(call).not.toHaveBeenCalled();
  });
});

describe('"Not relevant" on a mention', () => {
  it('hides it and counts it against the vendor that found it; undo reverses both', async () => {
    jest.spyOn(ListeningMatchModel, 'findOne').mockReturnValueOnce(lean({ _id: 'm1', sourceVendor: 'webz', irrelevantAt: null }) as never);
    const update = jest.spyOn(ListeningMatchModel, 'updateOne').mockResolvedValue({} as never);
    expect(await new ListeningService().markIrrelevant('org1', 'ws1', 'm1', 'u1')).toEqual({ irrelevant: true });
    expect((update.mock.calls[0][1] as any).$set).toMatchObject({ irrelevantBy: 'u1' });
    expect((VendorUsageModel.updateOne as jest.Mock).mock.calls[0][1].$inc).toEqual({ 'outcomes.mention_irrelevant': 1 });

    jest.spyOn(ListeningMatchModel, 'findOne').mockReturnValueOnce(lean({ _id: 'm1', sourceVendor: 'webz', irrelevantAt: new Date() }) as never);
    expect(await new ListeningService().markIrrelevant('org1', 'ws1', 'm1', 'u1', true)).toEqual({ irrelevant: false });
    expect((VendorUsageModel.updateOne as jest.Mock).mock.calls[1][1].$inc).toEqual({ 'outcomes.mention_irrelevant': -1 });
  });

  it('does nothing to vendor scores for mentions from connected networks', async () => {
    jest.spyOn(ListeningMatchModel, 'findOne').mockReturnValue(lean({ _id: 'm2', sourceVendor: null, irrelevantAt: null }) as never);
    jest.spyOn(ListeningMatchModel, 'updateOne').mockResolvedValue({} as never);
    await new ListeningService().markIrrelevant('org1', 'ws1', 'm2', 'u1');
    expect(VendorUsageModel.updateOne).not.toHaveBeenCalled();
  });
});

describe('vendor usage pulls', () => {
  it('reads X project usage and NewsAPI.ai tokens', async () => {
    const x = await USAGE_PULLERS.x!.pull({ bearerToken: 't' }, jest.fn().mockResolvedValue(res({ data: { project_usage: '1200', project_cap: '10000' } })) as never);
    expect(x).toEqual({ unit: 'posts read', used: 1200, limit: 10000, remaining: 8800 });
    const n = await USAGE_PULLERS.newsapiai!.pull({ apiKey: 'k' }, jest.fn().mockResolvedValue(res({ usedTokens: 300, availableTokens: 700 })) as never);
    expect(n).toEqual({ unit: 'tokens', used: 300, limit: 1000, remaining: 700 });
    await expect(USAGE_PULLERS.x!.pull({}, jest.fn() as never)).rejects.toThrow(/bearer token/);
  });

  it('stores the vendor’s number next to ours and the gap', async () => {
    expect(usageGapPercent(1000, 850)).toBe(15);
    expect(usageGapPercent(null, 5)).toBeNull();
    jest.spyOn(VendorReportedUsageModel, 'findOne').mockReturnValue(lean(null) as never);
    const save = jest.spyOn(VendorReportedUsageModel, 'updateOne').mockResolvedValue({} as never);
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(
      lean([{ vendorId: 'newsapiai', enabled: true, priority: 1, rollout: { mode: 'all', plans: [], organizationIds: [] }, window: { enabled: false }, keysEncrypted: encryptVendorKeys({ apiKey: 'k' }), unitCostsUsd: {} }]) as never
    );
    (VendorUsageModel.aggregate as jest.Mock).mockResolvedValue([{ n: 240 }]);
    const fetchImpl = jest.fn().mockResolvedValue(res({ usedTokens: 300, availableTokens: 700 }));
    expect(await pullVendorUsage(new Date('2026-11-29T12:00:00Z'), { only: 'newsapiai', fetchImpl: fetchImpl as never })).toEqual({ pulled: 1 });
    expect((save.mock.calls[0][1] as any).$set).toMatchObject({ used: 300, ourUnits: 240, gapPercent: 20, error: null });
  });
});
