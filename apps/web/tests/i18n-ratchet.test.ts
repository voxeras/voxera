import { execFileSync } from 'child_process';
import path from 'path';
import baseline from '../scripts/i18n-baseline.json';

describe('untranslated strings', () => {
  it('never goes up (new UI text must use t() or <T>)', () => {
    const out = execFileSync(process.execPath, [path.join(__dirname, '../scripts/i18n-report.mjs'), '--json'], { encoding: 'utf8' });
    const { total } = JSON.parse(out) as { total: number };
    // If this fails, wrap the new text in <T k="..."/> or t('...') and add the key to lib/i18n.
    expect(total).toBeLessThanOrEqual(baseline.maxHardCodedStrings);
  });
});
