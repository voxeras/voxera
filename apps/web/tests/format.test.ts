import { fmt, setFormatLocale } from '../lib/i18n/format';

describe('locale formatting', () => {
  afterEach(() => setFormatLocale('en'));

  it('groups numbers the Indian way in Indian languages', () => {
    setFormatLocale('hi');
    expect(fmt.number(1234567)).toBe('12,34,567');
    expect(fmt.currency(1500, 'INR', { maximumFractionDigits: 0 })).toBe('₹1,500');
    setFormatLocale('ta');
    expect(fmt.number(1234567)).toBe('12,34,567');
  });

  it('uses each language’s separators', () => {
    setFormatLocale('fr');
    expect(fmt.number(1234.5).replace(/\s/g, ' ')).toBe('1 234,5');
    setFormatLocale('pt');
    expect(fmt.number(1234.5)).toBe('1.234,5');
  });

  it('returns empty text for missing or invalid values', () => {
    expect(fmt.number(undefined)).toBe('');
    expect(fmt.number('abc')).toBe('');
    expect(fmt.date('not a date')).toBe('');
    expect(fmt.dateTime(null)).toBe('');
  });

  it('formats dates in the chosen language', () => {
    setFormatLocale('es');
    expect(fmt.date('2026-11-28T10:00:00Z', 'long')).toMatch(/noviembre de 2026/);
  });
});
