'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@voxera/ui';
import type { Organization } from '@voxera/types';
import { BRAND_KIT_FONTS } from '@voxera/constants';
import { organizationsApi } from '../../lib/api/organizations';
import { notify } from '../../lib/feedback/notify';
import { useI18n } from '../../lib/i18n/provider';

const MAX_LOGO_BYTES = 300 * 1024;

function readAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

/** Colors, fonts and logo the image editor offers. Available on every plan. */
export function BrandKitSettings({ organization }: { organization: Organization }) {
  const { t } = useI18n();
  const queryClient = useQueryClient();
  const kit = organization.brandKit;
  const [colors, setColors] = React.useState<string[]>(kit?.colors?.length ? kit.colors : ['#4F46E5']);
  const [headingFont, setHeadingFont] = React.useState(kit?.headingFont || 'Poppins');
  const [bodyFont, setBodyFont] = React.useState(kit?.bodyFont || 'Inter');
  const [logo, setLogo] = React.useState<string | null>(kit?.logoDataUrl || null);
  const [saving, setSaving] = React.useState(false);

  async function onLogo(file: File | undefined) {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      notify.error('Use a PNG, JPEG or WebP logo. A transparent PNG works best.');
      return;
    }
    if (file.size > MAX_LOGO_BYTES) {
      notify.error('Logo must be under 300 KB.');
      return;
    }
    setLogo(await readAsDataUrl(file));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    try {
      await organizationsApi.update(organization._id, {
        brandKit: { colors, headingFont, bodyFont, logoDataUrl: logo },
      } as never);
      queryClient.invalidateQueries({ queryKey: ['organizations'] });
      notify.success('Brand kit saved. It’s ready in the image editor.');
    } catch (err) {
      notify.error(err instanceof Error ? err.message : 'Brand kit couldn’t be saved.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h2 className="text-base font-semibold text-ink"><T k="ui.brandKitSettings.brandKit" /></h2>
        <p className="mt-1 text-sm text-ink/60"><T k="ui.brandKitSettings.yourLogoColorsAndFonts" /></p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium"><T k="ui.mediaImageEditor.logo" /></p>
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-28 items-center justify-center rounded-xl border border-dashed border-slate-300 bg-[repeating-conic-gradient(#e2e8f0_0%_25%,#f8fafc_0%_50%)] bg-[length:12px_12px] dark:border-slate-700">
            {logo ? <img src={logo} alt={t('brandKitSettings.brandLogo')} className="max-h-14 max-w-24 object-contain" /> : <span className="text-xs text-slate-400"><T k="ui.brandKitSettings.noLogo" /></span>}
          </div>
          <label className="cursor-pointer rounded-xl border border-line px-3 py-1.5 text-sm font-semibold hover:bg-canvas">
            <T k="ui.brandKitSettings.upload" />
            <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => onLogo(e.target.files?.[0])} />
          </label>
          {logo && (
            <button type="button" className="text-sm text-slate-500 hover:text-red-600" onClick={() => setLogo(null)}>
              <T k="common.remove" />
            </button>
          )}
        </div>
        <p className="text-xs text-slate-500"><T k="ui.brandKitSettings.pngJpegOrWebpUp" /></p>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-medium"><T k="ui.brandKitSettings.colors" /></p>
        <div className="flex flex-wrap items-center gap-2">
          {colors.map((c, i) => (
            <span key={i} className="flex items-center gap-1 rounded-full border border-line py-0.5 pl-0.5 pr-2">
              <input
                type="color"
                aria-label={t('brandKitSettings.brandColor', { n: String(i + 1) })}
                value={c}
                onChange={(e) => setColors(colors.map((x, j) => (j === i ? e.target.value.toUpperCase() : x)))}
                className="h-6 w-6 cursor-pointer rounded-full border-0 bg-transparent p-0"
              />
              <span className="font-mono text-xs">{c}</span>
              {colors.length > 1 && (
                <button type="button" aria-label={`Remove ${c}`} className="text-slate-400 hover:text-red-600" onClick={() => setColors(colors.filter((_, j) => j !== i))}>
                  ×
                </button>
              )}
            </span>
          ))}
          {colors.length < 8 && (
            <button type="button" className="rounded-full border border-dashed border-line px-3 py-1 text-xs" onClick={() => setColors([...colors, '#111827'])}>
              + Add color
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {(
          [
            ['Headline font', headingFont, setHeadingFont],
            ['Body font', bodyFont, setBodyFont],
          ] as const
        ).map(([label, value, setter]) => (
          <label key={label} className="block space-y-1 text-sm">
            <span className="font-medium">{label}</span>
            <select value={value} onChange={(e) => setter(e.target.value)} className="w-full rounded-xl border border-line bg-white px-3 py-2 dark:bg-slate-900" style={{ fontFamily: value }}>
              {BRAND_KIT_FONTS.map((f) => (
                <option key={f} value={f} style={{ fontFamily: f }}>
                  {f}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <Button type="submit" isLoading={saving}>
        <T k="ui.brandKitSettings.saveBrandKit" />
      </Button>
    </form>
  );
}
