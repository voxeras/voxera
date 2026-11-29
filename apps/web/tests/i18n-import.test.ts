import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

const script = path.join(__dirname, '../scripts/i18n-import.mjs');
const run = (...args: string[]) => execFileSync(process.execPath, [script, ...args, '--dry-run'], { encoding: 'utf8' });

describe('agency translation import', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'i18n-import-'));
  afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

  it('accepts good strings and skips stale, stray and broken-placeholder ones (CSV, mobile)', () => {
    const csv = path.join(dir, 'delivery.csv');
    fs.writeFileSync(
      csv,
      [
        'target,key,en,ta',
        'mobile,tabs.home,Home,முகப்பு',
        'mobile,calendar.next,Next (old text),அடுத்து',
        'mobile,no.such.key,Nope,இல்லை',
        'mobile,home.pausedMany,"{count} posts are paused and won\'t publish until you resume.","{n} பதிவுகள், நிறுத்தப்பட்டுள்ளன"',
      ].join('\n')
    );
    const out = run(csv);
    expect(out).toMatch(/mobile\/ta: (0|1) added, 0 updated, (0|1) unchanged, 3 rejected/);
    expect(out).toContain('calendar.next: stale');
    expect(out).toContain('no.such.key: not in English');
    expect(out).toContain('home.pausedMany: placeholders [{n}] differ from English [{count}]');
    expect(out).toContain('Dry run: nothing was written.');
  });

  it('guesses the target from the keys of a <lang>.json file', () => {
    const json = path.join(dir, 'gu.json');
    fs.writeFileSync(json, JSON.stringify({ 'addons.title': 'ઍડ-ઑન', 'addons.perMonth': '{price} / મહિનો' }));
    expect(run(json)).toMatch(/gu\.json → ui\/gu: \d+ added, \d+ updated, \d+ unchanged, 0 rejected/);
  });
});
