import { cropRect, filterString, outputSize, readableOn, rotatedSize, wrapText, type Adjustments } from './geometry';

export interface TextLayer {
  text: string;
  font: string;
  color: string;
  /** Text height as a share of the image width, in thousandths (e.g. 60 = 6%). */
  size: number;
  position: 'top' | 'center' | 'bottom';
  /** Background band behind the text, or null for none. */
  band: string | null;
  bold: boolean;
}

export interface LogoLayer {
  image: CanvasImageSource & { width: number; height: number };
  corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
  /** Logo width as a share of image width (0.05..0.4). */
  scale: number;
  opacity: number;
}

export interface EditState {
  ratio: number | null;
  zoom: number;
  panX: number;
  panY: number;
  rotation: 0 | 90 | 180 | 270;
  flipX: boolean;
  adjustments: Adjustments;
  text: TextLayer | null;
  logo: LogoLayer | null;
}

/** Draws the source rotated and flipped onto a new canvas, so cropping works in upright coordinates. */
export function orient(source: CanvasImageSource & { width: number; height: number }, rotation: number, flipX: boolean): HTMLCanvasElement {
  const { w, h } = rotatedSize(source.width, source.height, rotation);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.translate(w / 2, h / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  if (flipX) ctx.scale(-1, 1);
  ctx.drawImage(source, -source.width / 2, -source.height / 2);
  return canvas;
}

/** Renders the final image into `canvas` at up to maxEdge pixels on the long side. */
export function renderEdit(canvas: HTMLCanvasElement, oriented: HTMLCanvasElement, state: EditState, maxEdge = 2048) {
  const crop = cropRect(oriented.width, oriented.height, state.ratio, state.zoom, state.panX, state.panY);
  const { width, height } = outputSize(crop.w, crop.h, maxEdge);
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  ctx.filter = filterString(state.adjustments);
  ctx.drawImage(oriented, crop.x, crop.y, crop.w, crop.h, 0, 0, width, height);
  ctx.filter = 'none';

  if (state.text && state.text.text.trim()) {
    const t = state.text;
    const fontPx = Math.max(10, Math.round((t.size / 1000) * width));
    ctx.font = `${t.bold ? 700 : 400} ${fontPx}px "${t.font}", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const lines = wrapText(t.text, width * 0.86, (s) => ctx.measureText(s).width);
    const lineHeight = fontPx * 1.2;
    const blockH = lines.length * lineHeight;
    const pad = fontPx * 0.6;
    const top = t.position === 'top' ? width * 0.05 + pad : t.position === 'bottom' ? height - width * 0.05 - pad - blockH : (height - blockH) / 2;
    if (t.band) {
      ctx.fillStyle = t.band;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(0, top - pad, width, blockH + pad * 2);
      ctx.globalAlpha = 1;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.55)';
      ctx.shadowBlur = fontPx * 0.25;
    }
    ctx.fillStyle = t.color || (t.band ? readableOn(t.band) : '#ffffff');
    lines.forEach((line, i) => ctx.fillText(line, width / 2, top + lineHeight * (i + 0.5)));
    ctx.shadowColor = 'transparent';
    ctx.shadowBlur = 0;
  }

  if (state.logo) {
    const l = state.logo;
    const w = width * l.scale;
    const h = (l.image.height / l.image.width) * w;
    const m = width * 0.035;
    const x = l.corner.endsWith('left') ? m : width - w - m;
    const y = l.corner.startsWith('top') ? m : height - h - m;
    ctx.globalAlpha = l.opacity;
    ctx.drawImage(l.image, x, y, w, h);
    ctx.globalAlpha = 1;
  }
}

/** Loads a Blob into an ImageBitmap-like source. */
export async function loadImage(blob: Blob): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    // Revoke after decode; the decoded image stays usable.
    setTimeout(() => URL.revokeObjectURL(url), 0);
  }
}
