/** Pure maths for the image editor: crop frames, output size and filters. No DOM. */

export interface AspectPreset {
  id: string;
  label: string;
  hint: string;
  /** width / height; null keeps the photo's own shape. */
  ratio: number | null;
}

export const ASPECT_PRESETS: AspectPreset[] = [
  { id: 'original', label: 'Original', hint: 'Keep the photo’s shape', ratio: null },
  { id: '1:1', label: 'Square', hint: 'Instagram, Facebook, LinkedIn', ratio: 1 },
  { id: '4:5', label: 'Portrait 4:5', hint: 'Instagram feed', ratio: 4 / 5 },
  { id: '9:16', label: 'Vertical 9:16', hint: 'Stories, Reels, TikTok, Shorts', ratio: 9 / 16 },
  { id: '16:9', label: 'Landscape 16:9', hint: 'YouTube, X, LinkedIn', ratio: 16 / 9 },
  { id: '1.91:1', label: 'Link 1.91:1', hint: 'Facebook and LinkedIn link posts', ratio: 1.91 },
  { id: '2:3', label: 'Pin 2:3', hint: 'Pinterest', ratio: 2 / 3 },
];

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

/**
 * The part of the source image to keep. Starts from the largest frame of `ratio`
 * that fits, shrinks it by `zoom` (1 = no zoom), then slides it by pan (-1..1 on
 * each axis) within the room left over. Always stays inside the image.
 */
export function cropRect(srcW: number, srcH: number, ratio: number | null, zoom = 1, panX = 0, panY = 0): Rect {
  const r = ratio ?? srcW / srcH;
  let w = srcW;
  let h = w / r;
  if (h > srcH) {
    h = srcH;
    w = h * r;
  }
  const z = clamp(zoom, 1, 5);
  w /= z;
  h /= z;
  const slackX = srcW - w;
  const slackY = srcH - h;
  const x = slackX / 2 + (clamp(panX, -1, 1) * slackX) / 2;
  const y = slackY / 2 + (clamp(panY, -1, 1) * slackY) / 2;
  return { x: Math.round(x), y: Math.round(y), w: Math.round(w), h: Math.round(h) };
}

/** Output pixels: the crop at full resolution, but no side longer than maxEdge. */
export function outputSize(cropW: number, cropH: number, maxEdge = 2048): { width: number; height: number } {
  const scale = Math.min(1, maxEdge / Math.max(cropW, cropH));
  return { width: Math.max(1, Math.round(cropW * scale)), height: Math.max(1, Math.round(cropH * scale)) };
}

/** Width and height after rotating by a multiple of 90°. */
export function rotatedSize(w: number, h: number, rotation: number): { w: number; h: number } {
  return rotation % 180 === 0 ? { w, h } : { w: h, h: w };
}

export interface Adjustments {
  brightness: number; // 50..150, 100 = unchanged
  contrast: number;
  saturation: number;
  preset: 'none' | 'warm' | 'cool' | 'mono' | 'vivid' | 'fade';
}

export const DEFAULT_ADJUSTMENTS: Adjustments = { brightness: 100, contrast: 100, saturation: 100, preset: 'none' };

const PRESET_FILTERS: Record<Adjustments['preset'], string> = {
  none: '',
  warm: 'sepia(25%) saturate(115%)',
  cool: 'hue-rotate(-12deg) saturate(110%)',
  mono: 'grayscale(100%)',
  vivid: 'saturate(140%) contrast(108%)',
  fade: 'contrast(85%) brightness(108%) saturate(80%)',
};

/** A CSS/canvas filter string for the chosen adjustments. */
export function filterString(a: Adjustments): string {
  const parts = [];
  if (a.brightness !== 100) parts.push(`brightness(${a.brightness}%)`);
  if (a.contrast !== 100) parts.push(`contrast(${a.contrast}%)`);
  if (a.saturation !== 100) parts.push(`saturate(${a.saturation}%)`);
  if (PRESET_FILTERS[a.preset]) parts.push(PRESET_FILTERS[a.preset]);
  return parts.join(' ') || 'none';
}

/** Breaks text into lines no wider than maxWidth, measuring with the given function. */
export function wrapText(text: string, maxWidth: number, measure: (s: string) => number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split('\n')) {
    let line = '';
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (measure(next) <= maxWidth || !line) line = next;
      else {
        lines.push(line);
        line = word;
      }
    }
    lines.push(line);
  }
  return lines;
}

/** Black or white, whichever reads better on the given hex background. */
export function readableOn(hex: string): '#000000' | '#ffffff' {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return '#ffffff';
  const n = parseInt(m[1]!, 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r! + 0.7152 * g! + 0.0722 * b!;
  return luminance > 0.4 ? '#000000' : '#ffffff';
}
