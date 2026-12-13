'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import '@fontsource/inter/400.css';
import '@fontsource/inter/700.css';
import '@fontsource/poppins/400.css';
import '@fontsource/poppins/700.css';
import '@fontsource/playfair-display/400.css';
import '@fontsource/playfair-display/700.css';
import '@fontsource/roboto-slab/400.css';
import '@fontsource/roboto-slab/700.css';
import '@fontsource/space-grotesk/400.css';
import '@fontsource/space-grotesk/700.css';
import '@fontsource/noto-sans/400.css';
import '@fontsource/noto-sans/700.css';
import { Button } from '@voxera/ui';
import type { OrganizationBrandKit } from '@voxera/types';
import { BRAND_KIT_FONTS } from '@voxera/constants';
import { mediaApi, type MediaAssetRecord } from '../../lib/api/media';
import { ASPECT_PRESETS, DEFAULT_ADJUSTMENTS, type Adjustments } from '../../lib/image-editor/geometry';
import { loadImage, orient, renderEdit, type EditState, type TextLayer } from '../../lib/image-editor/render';
import { notify } from '../../lib/feedback/notify';

export const EDITOR_FONTS: readonly string[] = BRAND_KIT_FONTS;
const PRESETS: Array<{ id: Adjustments['preset']; label: string }> = [
  { id: 'none', label: 'None' },
  { id: 'vivid', label: 'Vivid' },
  { id: 'warm', label: 'Warm' },
  { id: 'cool', label: 'Cool' },
  { id: 'fade', label: 'Fade' },
  { id: 'mono', label: 'Mono' },
];

function Slider({ label, value, min, max, step = 1, onChange }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-xs">
      <span className="flex justify-between text-slate-500">
        {label}
        <span>{value}</span>
      </span>
      <input type="range" className="w-full" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-2 border-b border-line pb-4">
    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</h3>
    {children}
  </section>
);

/**
 * Crop to each network's shape, adjust, add brand text and logo, then save as a new
 * media asset (the original is kept). Everything runs in the browser on a canvas.
 */
export function ImageEditor({
  asset,
  brandKit,
  onClose,
  onSaved,
}: {
  asset: MediaAssetRecord;
  brandKit?: Partial<OrganizationBrandKit> | null;
  onClose: () => void;
  onSaved: (saved: MediaAssetRecord) => void;
}) {
  const { t } = useI18n();
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const [source, setSource] = React.useState<HTMLImageElement | null>(null);
  const [logoImage, setLogoImage] = React.useState<HTMLImageElement | null>(null);
  const [loadError, setLoadError] = React.useState<string | null>(null);
  const [saving, setSaving] = React.useState(false);
  const colors = brandKit?.colors?.length ? brandKit.colors : ['#ffffff', '#111827', '#4f46e5'];
  const [aspectId, setAspectId] = React.useState('original');
  const [state, setState] = React.useState<Omit<EditState, 'ratio' | 'logo'>>({
    zoom: 1,
    panX: 0,
    panY: 0,
    rotation: 0,
    flipX: false,
    adjustments: DEFAULT_ADJUSTMENTS,
    text: null,
  });
  const [logo, setLogo] = React.useState<{ on: boolean; corner: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right'; scale: number; opacity: number }>({
    on: false,
    corner: 'bottom-right',
    scale: 0.16,
    opacity: 0.9,
  });
  const drag = React.useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  React.useEffect(() => {
    let cancelled = false;
    mediaApi
      .content(asset._id)
      .then(loadImage)
      .then((img) => !cancelled && setSource(img))
      .catch(() => !cancelled && setLoadError('We couldn’t open this image. Try again, or upload it again.'));
    return () => {
      cancelled = true;
    };
  }, [asset._id]);

  React.useEffect(() => {
    if (!brandKit?.logoDataUrl) return;
    const img = new Image();
    img.src = brandKit.logoDataUrl;
    img.decode().then(() => setLogoImage(img)).catch(() => undefined);
  }, [brandKit?.logoDataUrl]);

  const oriented = React.useMemo(() => (source ? orient(source, state.rotation, state.flipX) : null), [source, state.rotation, state.flipX]);
  const ratio = ASPECT_PRESETS.find((p) => p.id === aspectId)?.ratio ?? null;
  const fullState: EditState = React.useMemo(
    () => ({ ...state, ratio, logo: logo.on && logoImage ? { image: logoImage, corner: logo.corner, scale: logo.scale, opacity: logo.opacity } : null }),
    [state, ratio, logo, logoImage]
  );

  React.useEffect(() => {
    if (!oriented || !canvasRef.current) return;
    const draw = () => canvasRef.current && renderEdit(canvasRef.current, oriented, fullState, 1080);
    // Make sure the chosen font is loaded before drawing text with it.
    if (fullState.text?.text) {
      document.fonts.load(`${fullState.text.bold ? 700 : 400} 40px "${fullState.text.font}"`).then(draw, draw);
    } else draw();
  }, [oriented, fullState]);

  const set = (patch: Partial<typeof state>) => setState((s) => ({ ...s, ...patch }));
  const setAdj = (patch: Partial<Adjustments>) => setState((s) => ({ ...s, adjustments: { ...s.adjustments, ...patch } }));
  const setText = (patch: Partial<TextLayer>) =>
    setState((s) => ({
      ...s,
      text: { text: '', font: brandKit?.headingFont || 'Poppins', color: '#ffffff', size: 70, position: 'bottom', band: null, bold: true, ...(s.text || {}), ...patch },
    }));

  async function save() {
    if (!oriented) return;
    setSaving(true);
    try {
      if (fullState.text?.text) await document.fonts.load(`${fullState.text.bold ? 700 : 400} 40px "${fullState.text.font}"`);
      const out = document.createElement('canvas');
      renderEdit(out, oriented, fullState, 2048);
      const dataUrl = out.toDataURL('image/jpeg', 0.9);
      const base = (asset.originalFilename || 'image').replace(/\.[^.]+$/, '');
      const saved = await mediaApi.studioSave({ dataUrl, filename: `${base}-edited-${aspectId.replace(':', 'x')}.jpg` });
      notify.success('Saved as a new image. The original is unchanged.');
      onSaved(saved);
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Couldn’t save the image.');
    } finally {
      setSaving(false);
    }
  }

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[80] flex bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-label={t('ui.mediaImageEditor.editImage')}>
      <div className="mx-auto flex w-full max-w-6xl overflow-hidden rounded-2xl bg-card shadow-2xl">
        <div
          className="flex flex-1 cursor-grab items-center justify-center bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#f8fafc_0%_50%)] bg-[length:20px_20px] p-6 active:cursor-grabbing dark:bg-slate-900"
          onPointerDown={(e) => {
            drag.current = { x: e.clientX, y: e.clientY, panX: state.panX, panY: state.panY };
            (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            if (!drag.current || (state.zoom === 1 && ratio === null)) return;
            const dx = (e.clientX - drag.current.x) / 200;
            const dy = (e.clientY - drag.current.y) / 200;
            set({ panX: Math.max(-1, Math.min(1, drag.current.panX - dx)), panY: Math.max(-1, Math.min(1, drag.current.panY - dy)) });
          }}
          onPointerUp={() => (drag.current = null)}
        >
          {loadError ? (
            <p className="rounded-xl bg-white p-4 text-sm text-red-600">{loadError}</p>
          ) : !source ? (
            <p className="text-sm text-slate-500"><T k="ui.mediaImageEditor.openingImage" /></p>
          ) : (
            <canvas ref={canvasRef} className="max-h-[78vh] max-w-full rounded-lg shadow-lg" aria-label={t('ui.mediaImageEditor.previewOfTheEditedImage')} />
          )}
        </div>

        <aside className="flex w-80 shrink-0 flex-col border-l border-line">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 className="text-sm font-semibold text-ink"><T k="ui.mediaImageEditor.editImage" /></h2>
            <button type="button" className="text-slate-400 hover:text-ink" aria-label={t('ui.mediaImageEditor.closeEditor')} onClick={onClose}>
              ✕
            </button>
          </div>
          <div className="flex-1 space-y-4 overflow-y-auto p-4">
            <Section title={t('ui.aiImageGenerator.shape')}>
              <div className="grid grid-cols-2 gap-1.5">
                {ASPECT_PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    title={t(p.hint as string)}
                    onClick={() => {
                      setAspectId(p.id);
                      set({ panX: 0, panY: 0 });
                    }}
                    className={`rounded-lg border px-2 py-1.5 text-left text-xs ${aspectId === p.id ? 'border-indigo-500 bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' : 'border-line hover:bg-slate-50 dark:hover:bg-slate-900'}`}
                  >
                    <T k={p.label} />
                    <span className="block truncate text-[10px] font-normal text-slate-500"><T k={p.hint} /></span>
                  </button>
                ))}
              </div>
              <Slider label={t('ui.mediaImageEditor.zoom')} value={state.zoom} min={1} max={4} step={0.05} onChange={(zoom) => set({ zoom })} />
              <p className="text-[11px] text-slate-500"><T k="ui.mediaImageEditor.dragThePictureToReposition" /></p>
              <div className="flex gap-1.5">
                <Button size="sm" variant="outline" onClick={() => set({ rotation: (((state.rotation + 270) % 360) as EditState['rotation']), panX: 0, panY: 0 })}>
                  ⟲ Rotate
                </Button>
                <Button size="sm" variant="outline" onClick={() => set({ rotation: (((state.rotation + 90) % 360) as EditState['rotation']), panX: 0, panY: 0 })}>
                  ⟳ Rotate
                </Button>
                <Button size="sm" variant="outline" onClick={() => set({ flipX: !state.flipX })}>
                  ⇋ Flip
                </Button>
              </div>
            </Section>

            <Section title={t('ui.mediaImageEditor.adjust')}>
              <div className="flex flex-wrap gap-1.5">
                {PRESETS.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setAdj({ preset: p.id })}
                    className={`rounded-full border px-2.5 py-1 text-xs ${state.adjustments.preset === p.id ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300' : 'border-line'}`}
                  >
                    <T k={p.label} />
                  </button>
                ))}
              </div>
              <Slider label={t('ui.mediaImageEditor.brightness')} value={state.adjustments.brightness} min={50} max={150} onChange={(brightness) => setAdj({ brightness })} />
              <Slider label={t('ui.mediaImageEditor.contrast')} value={state.adjustments.contrast} min={50} max={150} onChange={(contrast) => setAdj({ contrast })} />
              <Slider label={t('ui.mediaImageEditor.saturation')} value={state.adjustments.saturation} min={0} max={200} onChange={(saturation) => setAdj({ saturation })} />
            </Section>

            <Section title={t('ui.advocacy.text')}>
              <textarea
                rows={2}
                placeholder={t('ui.mediaImageEditor.addAHeadline')}
                aria-label={t('ui.mediaImageEditor.overlayText')}
                value={state.text?.text || ''}
                onChange={(e) => setText({ text: e.target.value })}
                className="w-full rounded-lg border border-line bg-white p-2 text-sm dark:bg-slate-900"
              />
              {state.text?.text ? (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <select aria-label={t('ui.mediaImageEditor.font')} className="rounded-lg border border-line bg-white px-2 py-1 text-xs dark:bg-slate-900" value={state.text.font} onChange={(e) => setText({ font: e.target.value })}>
                      {EDITOR_FONTS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <select aria-label={t('ui.mediaImageEditor.textPosition')} className="rounded-lg border border-line bg-white px-2 py-1 text-xs dark:bg-slate-900" value={state.text.position} onChange={(e) => setText({ position: e.target.value as TextLayer['position'] })}>
                      <option value="top"><T k="ui.mediaImageEditor.top" /></option>
                      <option value="center"><T k="ui.mediaImageEditor.middle" /></option>
                      <option value="bottom"><T k="ui.mediaImageEditor.bottom" /></option>
                    </select>
                  </div>
                  <Slider label={t('ui.mediaImageEditor.size')} value={state.text.size} min={30} max={160} onChange={(size) => setText({ size })} />
                  <div className="space-y-1">
                    <p className="text-[11px] text-slate-500"><T k="ui.mediaImageEditor.textColor" /></p>
                    <div className="flex flex-wrap gap-1.5">
                      {[...new Set([...colors, '#ffffff', '#000000'])].map((c) => (
                        <button key={c} type="button" aria-label={t('imageEditor.textColor', { color: String(c) })} onClick={() => setText({ color: c })} className={`h-6 w-6 rounded-full border ${state.text?.color === c ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-line'}`} style={{ background: c }} />
                      ))}
                    </div>
                    <p className="pt-1 text-[11px] text-slate-500"><T k="ui.mediaImageEditor.backgroundBand" /></p>
                    <div className="flex flex-wrap gap-1.5">
                      <button type="button" onClick={() => setText({ band: null })} className={`h-6 rounded-full border px-2 text-[10px] ${state.text.band === null ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-line'}`}>
                        <T k="common.none" />
                      </button>
                      {[...new Set([...colors, '#000000'])].map((c) => (
                        <button key={c} type="button" aria-label={t('imageEditor.bandColor', { color: String(c) })} onClick={() => setText({ band: c })} className={`h-6 w-6 rounded-full border ${state.text?.band === c ? 'ring-2 ring-indigo-500 ring-offset-1' : 'border-line'}`} style={{ background: c }} />
                      ))}
                    </div>
                  </div>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={state.text.bold} onChange={(e) => setText({ bold: e.target.checked })} />{' '}<T k="ui.mediaImageEditor.bold" />
                  </label>
                </>
              ) : null}
            </Section>

            <Section title={t('ui.mediaImageEditor.logo')}>
              {brandKit?.logoDataUrl ? (
                <>
                  <label className="flex items-center gap-2 text-xs">
                    <input type="checkbox" checked={logo.on} onChange={(e) => setLogo({ ...logo, on: e.target.checked })} />{' '}<T k="ui.mediaImageEditor.addBrandLogo" />
                  </label>
                  {logo.on && (
                    <>
                      <select aria-label={t('ui.mediaImageEditor.logoPosition')} className="w-full rounded-lg border border-line bg-white px-2 py-1 text-xs dark:bg-slate-900" value={logo.corner} onChange={(e) => setLogo({ ...logo, corner: e.target.value as typeof logo.corner })}>
                        <option value="top-left"><T k="ui.mediaImageEditor.topLeft" /></option>
                        <option value="top-right"><T k="ui.mediaImageEditor.topRight" /></option>
                        <option value="bottom-left"><T k="ui.mediaImageEditor.bottomLeft" /></option>
                        <option value="bottom-right"><T k="ui.mediaImageEditor.bottomRight" /></option>
                      </select>
                      <Slider label={t('ui.mediaImageEditor.size')} value={Math.round(logo.scale * 100)} min={5} max={40} onChange={(v) => setLogo({ ...logo, scale: v / 100 })} />
                      <Slider label={t('ui.mediaImageEditor.opacity')} value={Math.round(logo.opacity * 100)} min={20} max={100} onChange={(v) => setLogo({ ...logo, opacity: v / 100 })} />
                    </>
                  )}
                </>
              ) : (
                <p className="text-xs text-slate-500"><T k="ui.mediaImageEditor.addALogoAndBrand" /></p>
              )}
            </Section>
          </div>
          <div className="flex gap-2 border-t border-line p-4">
            <Button variant="outline" className="flex-1" onClick={onClose}>
              <T k="feedback.cancel" />
            </Button>
            <Button variant="primary" className="flex-1" isLoading={saving} disabled={!source} onClick={save}>
              <T k="ui.mediaImageEditor.saveCopy" />
            </Button>
          </div>
        </aside>
      </div>
    </div>
  );
}
