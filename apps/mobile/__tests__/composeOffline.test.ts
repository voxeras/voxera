import { previewFor, visibleLength } from '../src/services/previews';
import { createOfflineDrafts, isOfflineError } from '../src/services/offlineDrafts';

function memoryStore() {
  const data = new Map<string, string>();
  return { data, getItem: async (k: string) => data.get(k) ?? null, setItem: async (k: string, v: string) => void data.set(k, v) };
}

describe('network previews', () => {
  it('folds long Instagram captions after 125 characters on a word boundary', () => {
    const text = 'Our summer menu is here '.repeat(10);
    const p = previewFor('instagram', text, { images: 1, videos: 0 });
    expect(p.folded).toBe(true);
    expect(visibleLength(p.visible)).toBeLessThanOrEqual(125);
    expect(p.visible.endsWith(' ')).toBe(false);
    expect(p.warnings).toEqual([]);
  });

  it('flags text over the limit and missing or extra media', () => {
    const x = previewFor('x', 'a'.repeat(290));
    expect(x.overBy).toBe(10);
    expect(x.warnings[0]).toMatch(/Remove 10/);
    expect(previewFor('instagram', 'hi').warnings).toContain('Instagram needs an image or video.');
    expect(previewFor('youtube', 'hi', { images: 1, videos: 0 }).warnings).toEqual(expect.arrayContaining(['YouTube needs a video.']));
    expect(previewFor('x', 'hi', { images: 5, videos: 0 }).warnings).toContain('X takes up to 4 images.');
  });

  it('counts an emoji as one character', () => {
    expect(visibleLength('hi 👋')).toBe(4);
    expect(previewFor('bluesky', '👋'.repeat(300)).overBy).toBe(0);
  });
});

describe('offline drafts', () => {
  const draft = { text: 'Launch day!', accountIds: ['a1'], mediaIds: [], providerOptions: {} };

  it('recognises connection failures but not server refusals', () => {
    expect(isOfflineError(new TypeError('Network request failed'))).toBe(true);
    expect(isOfflineError(new Error("You're offline or the server can't be reached."))).toBe(true);
    expect(isOfflineError(new Error('Write the post first'))).toBe(false);
  });

  it('sends waiting drafts, keeps refused ones with the reason, and stops at the first connection failure', async () => {
    const store = memoryStore();
    const drafts = createOfflineDrafts(store);
    await drafts.add({ ...draft, text: 'one' });
    await drafts.add({ ...draft, text: 'two' });
    await drafts.add({ ...draft, text: 'three' });
    const send = jest
      .fn()
      .mockResolvedValueOnce(undefined)
      .mockRejectedValueOnce(new Error('This account needs to be reconnected'))
      .mockRejectedValueOnce(new TypeError('Network request failed'));
    const result = await drafts.sync(send);
    expect(result).toEqual({ sent: 1, waiting: 1, failed: 1, offline: true });
    const left = await drafts.list();
    expect(left.map((d) => d.text)).toEqual(['two', 'three']);
    expect(left[0]!.error).toMatch(/reconnected/);

    // Back online: the refused one stays put until someone deals with it.
    const again = jest.fn().mockResolvedValue(undefined);
    expect(await drafts.sync(again)).toMatchObject({ sent: 1, failed: 1 });
    expect(again).toHaveBeenCalledTimes(1);
  });

  it('keeps a draft added while a sync is running', async () => {
    const store = memoryStore();
    const drafts = createOfflineDrafts(store);
    await drafts.add({ ...draft, text: 'first' });
    await drafts.sync(async () => {
      await drafts.add({ ...draft, text: 'added mid-sync' });
    });
    expect((await drafts.list()).map((d) => d.text)).toEqual(['added mid-sync']);
  });

  it('remembers the post being written, and survives corrupt storage', async () => {
    const store = memoryStore();
    const drafts = createOfflineDrafts(store);
    await drafts.saveWorking({ text: 'half written', accountIds: ['a1'], mediaIds: [] });
    expect(await drafts.loadWorking()).toMatchObject({ text: 'half written' });
    await drafts.clearWorking();
    expect(await drafts.loadWorking()).toBeNull();
    store.data.set('voxera.offlineDrafts', '{not json');
    expect(await drafts.list()).toEqual([]);
  });
});
