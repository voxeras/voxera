import { VendorConfigModel } from '@voxera/db/models/vendor-config.model';
import { VendorUsageModel } from '@voxera/db/models/vendor-usage.model';
import { encryptVendorKeys } from '@voxera/db';
import { resetVendorState, setVendorDbReadyForTests } from '../src/common/vendors';
import { buildWebzQuery, mapWebzPost, webzSource } from '../src/modules/listening/sources/webz';
import { mapNewsApiArticle, newsApiAiSource } from '../src/modules/listening/sources/newsapiai';
import { mentionId, normalizeUrl } from '../src/modules/listening/sources/util';
import { searchWebMentions } from '../src/modules/listening/sources';

const lean = <T>(v: T) => ({ lean: async () => v, select: () => ({ lean: async () => v }) });
const res = (body: unknown, status = 200) => ({ ok: status < 400, status, text: async () => JSON.stringify(body) });
const since = new Date('2026-11-28T00:00:00Z');
const cfg = (vendorId: string, priority: number, keys: Record<string, string> | null, over: Record<string, unknown> = {}) => ({
  vendorId,
  enabled: true,
  priority,
  rollout: { mode: 'all', plans: [], organizationIds: [] },
  window: { enabled: false, start: '00:00', end: '23:59', timezone: 'UTC' },
  keysEncrypted: keys ? encryptVendorKeys(keys) : null,
  monthlyBudgetUsd: null,
  hardCap: false,
  unitCostsUsd: {},
  ...over,
});

describe('web mention ids', () => {
  it('treats the same article with tracking parameters as one mention', () => {
    expect(normalizeUrl('https://www.Example.com/a/b/?utm_source=x&id=7#top')).toBe('https://example.com/a/b?id=7');
    expect(mentionId('https://example.com/a?utm_medium=y')).toBe(mentionId('https://www.example.com/a/'));
  });
});

describe('Webz.io', () => {
  it('builds a query with site type and language filters', () => {
    expect(buildWebzQuery('acme shoes', ['news', 'forums'], ['en', 'hi'])).toBe('"acme shoes" (site_type:news OR site_type:discussions) (language:english OR language:hindi)');
    expect(buildWebzQuery('acme OR "acme inc"', ['blogs'])).toBe('acme OR "acme inc" site_type:blogs');
  });

  it('maps posts to mentions and asks only for content crawled since the last run', async () => {
    const fetch = jest.fn().mockResolvedValue(
      res({
        posts: [
          { url: 'https://forum.example/t/1', title: 'Acme broke', text: 'My acme shoes broke.', author: 'ravi', published: '2026-11-28T05:00:00Z', language: 'english', thread: { site_type: 'discussions', site: 'forum.example' } },
          { title: 'no url' },
        ],
      })
    );
    const out = await webzSource.search({ query: 'acme', kinds: ['forums'], since }, { token: 'tok' }, fetch as never);
    const url = new URL(fetch.mock.calls[0][0]);
    expect(url.searchParams.get('ts')).toBe(String(since.getTime()));
    expect(url.searchParams.get('token')).toBe('tok');
    expect(out.units).toEqual({ call: 1, result: 2 });
    expect(out.mentions).toHaveLength(1);
    expect(out.mentions[0]).toMatchObject({ kind: 'forums', author: 'ravi', site: 'forum.example', text: 'Acme broke. My acme shoes broke.' });
  });

  it('marks auth failures as not worth retrying', async () => {
    await expect(webzSource.search({ query: 'a', kinds: ['news'], since }, { token: 'bad' }, jest.fn().mockResolvedValue(res({ message: 'Invalid token' }, 401)) as never)).rejects.toMatchObject({ retryable: false });
  });

  it('defaults unknown site types to news', () => {
    expect(mapWebzPost({ url: 'https://n.example/x', title: 'T', text: '', thread: {} })).toMatchObject({ kind: 'news', text: 'T' });
  });
});

describe('NewsAPI.ai', () => {
  it('searches news and blogs only, and drops articles older than the last run', async () => {
    const fetch = jest.fn().mockResolvedValue(
      res({
        articles: {
          results: [
            { url: 'https://n.example/new', title: 'New', body: 'Body', dateTimePub: '2026-11-28T08:00:00Z', dataType: 'news', source: { title: 'N', uri: 'n.example' } },
            { url: 'https://n.example/old', title: 'Old', body: 'Body', dateTimePub: '2026-11-27T23:00:00Z', dataType: 'blog' },
          ],
        },
      })
    );
    const out = await newsApiAiSource.search({ query: 'acme', kinds: ['news', 'blogs', 'forums'], since }, { apiKey: 'k' }, fetch as never);
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body).toMatchObject({ keyword: 'acme', dataType: ['news', 'blog'], dateStart: '2026-11-28' });
    expect(out.mentions.map((m) => m.title)).toEqual(['New']);
    expect(out.units).toEqual({ search: 1 });
    expect(await newsApiAiSource.search({ query: 'a', kinds: ['forums'], since }, { apiKey: 'k' }, fetch as never)).toEqual({ mentions: [], units: {} });
  });

  it('maps blog articles to the blogs kind', () => {
    expect(mapNewsApiArticle({ url: 'https://b.example/p', title: 'P', body: 'x', dataType: 'blog' })!.kind).toBe('blogs');
  });
});

describe('choosing a listening vendor', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    resetVendorState();
    setVendorDbReadyForTests(true);
    jest.spyOn(VendorUsageModel, 'aggregate').mockResolvedValue([] as never);
    jest.spyOn(VendorUsageModel, 'updateOne').mockResolvedValue({} as never);
  });
  afterAll(() => setVendorDbReadyForTests(null));

  it('skips vendors without a key, falls back when one fails, and meters the one that answered', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(
      lean([cfg('data_partner', 50, null, { enabled: false }), cfg('webz', 1, { token: 'tok' }), cfg('newsapiai', 2, { apiKey: 'k' })]) as never
    );
    const fetch = jest
      .fn()
      .mockResolvedValueOnce(res({ message: 'Server error' }, 503))
      .mockResolvedValueOnce(res({ articles: { results: [{ url: 'https://n.example/a', title: 'A', body: 'b', dateTimePub: '2026-11-28T09:00:00Z' }] } }));
    const out = await searchWebMentions({ organizationId: 'org1', query: 'acme fall', kinds: ['news'], since }, fetch as never);
    expect(out.vendorId).toBe('newsapiai');
    expect(out.mentions).toHaveLength(1);
    expect(out.notes[0]).toMatch(/Webz.io: Server error/);
    const recorded = (VendorUsageModel.updateOne as jest.Mock).mock.calls.map((c) => [c[0].vendorId, c[1].$inc]);
    expect(recorded).toEqual([
      ['webz', expect.objectContaining({ calls: 1, failures: 1 })],
      ['newsapiai', expect.objectContaining({ 'units.search': 1, calls: 1 })],
    ]);
  });

  it('shares one paid call between streams asking the same thing', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([cfg('webz', 1, { token: 'tok' })]) as never);
    const fetch = jest.fn().mockResolvedValue(res({ posts: [{ url: 'https://n.example/z', title: 'Z', text: 'z', thread: { site_type: 'news' } }] }));
    const input = { organizationId: 'org1', query: 'Acme Cache', kinds: ['news'] as const, since };
    await searchWebMentions({ ...input, kinds: ['news'] }, fetch as never);
    const second = await searchWebMentions({ ...input, organizationId: 'org2', query: 'acme cache', kinds: ['news'] }, fetch as never);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(second.mentions).toHaveLength(1);
  });

  it('explains what is missing when no vendor is switched on', async () => {
    jest.spyOn(VendorConfigModel, 'find').mockReturnValue(lean([cfg('data_partner', 1, null, { enabled: false })]) as never);
    const out = await searchWebMentions({ organizationId: 'org1', query: 'acme', kinds: ['news'], since }, jest.fn() as never);
    expect(out.mentions).toEqual([]);
    expect(out.notes[0]).toMatch(/need a listening data vendor/);
  });
});
