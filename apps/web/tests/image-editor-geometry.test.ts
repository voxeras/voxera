import { cropRect, outputSize, rotatedSize, filterString, wrapText, readableOn, DEFAULT_ADJUSTMENTS } from '../lib/image-editor/geometry';

describe('image editor geometry', () => {
  it('fits the largest square into a landscape photo, centered', () => {
    expect(cropRect(4000, 3000, 1)).toEqual({ x: 500, y: 0, w: 3000, h: 3000 });
  });
  it('fits 9:16 into a landscape photo using full height', () => {
    const r = cropRect(1920, 1080, 9 / 16);
    expect(r.h).toBe(1080);
    expect(r.w).toBe(608);
  });
  it('keeps the original shape when no ratio is chosen', () => {
    expect(cropRect(1200, 800, null)).toEqual({ x: 0, y: 0, w: 1200, h: 800 });
  });
  it('zooms in and pans without leaving the image', () => {
    const r = cropRect(1000, 1000, 1, 2, 1, -1);
    expect(r).toEqual({ x: 500, y: 0, w: 500, h: 500 });
    const far = cropRect(1000, 1000, 1, 2, 5, 5);
    expect(far.x + far.w).toBeLessThanOrEqual(1000);
    expect(far.y + far.h).toBeLessThanOrEqual(1000);
  });
  it('caps the long edge of the output', () => {
    expect(outputSize(4000, 3000, 2048)).toEqual({ width: 2048, height: 1536 });
    expect(outputSize(800, 600, 2048)).toEqual({ width: 800, height: 600 });
  });
  it('swaps sides for quarter turns', () => {
    expect(rotatedSize(100, 50, 90)).toEqual({ w: 50, h: 100 });
    expect(rotatedSize(100, 50, 180)).toEqual({ w: 100, h: 50 });
  });
  it('builds filters only for changed values', () => {
    expect(filterString(DEFAULT_ADJUSTMENTS)).toBe('none');
    expect(filterString({ ...DEFAULT_ADJUSTMENTS, brightness: 120, preset: 'mono' })).toBe('brightness(120%) grayscale(100%)');
  });
  it('wraps text to the frame', () => {
    expect(wrapText('one two three four', 9, (s) => s.length)).toEqual(['one two', 'three', 'four']);
    expect(wrapText('a\nb', 10, (s) => s.length)).toEqual(['a', 'b']);
  });
  it('picks readable text colors', () => {
    expect(readableOn('#ffffff')).toBe('#000000');
    expect(readableOn('#1e1b4b')).toBe('#ffffff');
  });
});
