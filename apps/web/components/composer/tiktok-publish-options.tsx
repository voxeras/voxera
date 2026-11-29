'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { tiktokApi } from '../../lib/api/tiktok';

export interface TikTokPublishOptionsValue {
  /** Empty until the creator picks one: TikTok forbids a preset visibility. */
  privacyLevel: string;
  allowComment: boolean;
  allowDuet: boolean;
  allowStitch: boolean;
  discloseContent: boolean;
  yourBrand: boolean;
  brandedContent: boolean;
}

export const EMPTY_TIKTOK_OPTIONS: TikTokPublishOptionsValue = {
  privacyLevel: '',
  allowComment: false,
  allowDuet: false,
  allowStitch: false,
  discloseContent: false,
  yourBrand: false,
  brandedContent: false,
};

const PRIVACY_LABELS: Record<string, string> = {
  PUBLIC_TO_EVERYONE: 'Everyone',
  MUTUAL_FOLLOW_FRIENDS: 'Friends',
  FOLLOWER_OF_CREATOR: 'Followers',
  SELF_ONLY: 'Only me',
};

/** Why the TikTok post can't go out yet, or null when it can. */
export function tiktokOptionsProblem(value: TikTokPublishOptionsValue): string | null {
  if (!value.privacyLevel) return 'Choose who can view your TikTok video.';
  if (value.discloseContent && !value.yourBrand && !value.brandedContent) {
    return 'You turned on content disclosure. Choose “Your brand”, “Branded content”, or both.';
  }
  if (value.brandedContent && value.privacyLevel === 'SELF_ONLY') return 'Branded content can’t be private. Choose another visibility.';
  return null;
}

/** What the API and TikTok adapter expect. */
export function tiktokProviderOptions(value: TikTokPublishOptionsValue) {
  return {
    privacyLevel: value.privacyLevel,
    disableComment: !value.allowComment,
    disableDuet: !value.allowDuet,
    disableStitch: !value.allowStitch,
    yourBrand: value.discloseContent && value.yourBrand,
    brandedContent: value.discloseContent && value.brandedContent,
  };
}

function Toggle({ label, checked, disabled, hint, onChange }: { label: string; checked: boolean; disabled?: boolean; hint?: string; onChange: (v: boolean) => void }) {
  return (
    <label className={`flex items-start gap-2 text-sm ${disabled ? 'opacity-50' : ''}`}>
      <input type="checkbox" className="mt-0.5" checked={checked && !disabled} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>
        {label}
        {hint && <span className="block text-xs text-slate-500">{hint}</span>}
      </span>
    </label>
  );
}

/**
 * The TikTok controls TikTok's Content Sharing Guidelines require on the posting screen:
 * creator identity, a visibility picker with no default, interaction toggles respecting the
 * creator's settings, commercial-content disclosure, and the legal consent notice.
 */
export function TikTokPublishOptions({
  accountId,
  value,
  onChange,
}: {
  accountId: string;
  value: TikTokPublishOptionsValue;
  onChange: (next: TikTokPublishOptionsValue) => void;
}) {
  const { t } = useI18n();
  const info = useQuery({ queryKey: ['tiktok-creator', accountId], queryFn: () => tiktokApi.creatorInfo(accountId), enabled: !!accountId, staleTime: 60_000 });
  const set = (patch: Partial<TikTokPublishOptionsValue>) => onChange({ ...value, ...patch });
  const c = info.data;
  const problem = tiktokOptionsProblem(value);

  return (
    <div className="mt-4 space-y-4 rounded-2xl border border-cyan-200 bg-cyan-50/40 p-4 dark:border-cyan-900/40 dark:bg-cyan-950/20">
      <div className="flex items-center gap-3">
        {c?.avatarUrl ? <img src={c.avatarUrl} alt="" className="h-9 w-9 rounded-full" /> : <div className="h-9 w-9 rounded-full bg-slate-200 dark:bg-slate-700" />}
        <div className="text-sm">
          <p className="font-semibold">{'TikTok'}</p>
          <p className="text-slate-500">
            {info.isLoading ? 'Loading creator…' : c ? `Posting as ${c.nickname}${c.username ? ` (@${c.username})` : ''}` : 'Couldn’t load the TikTok account. Reconnect it and try again.'}
          </p>
        </div>
      </div>

      <label className="block space-y-1.5 text-sm">
        <span className="font-medium"><T k="ui.tiktokPublishOptions.whoCanViewThisVideo" /></span>
        <select
          className="w-full rounded-xl border border-line bg-white px-3 py-2 dark:bg-slate-900"
          value={value.privacyLevel}
          onChange={(e) => set({ privacyLevel: e.target.value })}
          disabled={!c}
        >
          <option value="" disabled>
            <T k="ui.tiktokPublishOptions.selectVisibility" />
          </option>
          {(c?.privacyLevelOptions || []).map((level) => (
            <option key={level} value={level} disabled={value.brandedContent && level === 'SELF_ONLY'}>
              {PRIVACY_LABELS[level] || level}
              {value.brandedContent && level === 'SELF_ONLY' ? ' (not allowed for branded content)' : ''}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-2">
        <p className="text-sm font-medium"><T k="ui.tiktokPublishOptions.allowViewersTo" /></p>
        <Toggle label={t('ui.previewsFacebookPreview.comment')} checked={value.allowComment} disabled={c?.commentDisabled} hint={c?.commentDisabled ? 'Turned off in this account’s TikTok settings' : undefined} onChange={(v) => set({ allowComment: v })} />
        <Toggle label={t('ui.tiktokPublishOptions.duet')} checked={value.allowDuet} disabled={c?.duetDisabled} hint={c?.duetDisabled ? 'Turned off in this account’s TikTok settings' : undefined} onChange={(v) => set({ allowDuet: v })} />
        <Toggle label={t('ui.tiktokPublishOptions.stitch')} checked={value.allowStitch} disabled={c?.stitchDisabled} hint={c?.stitchDisabled ? 'Turned off in this account’s TikTok settings' : undefined} onChange={(v) => set({ allowStitch: v })} />
      </div>

      <div className="space-y-2 border-t border-cyan-200/70 pt-3 dark:border-cyan-900/40">
        <Toggle
          label={t('ui.tiktokPublishOptions.discloseVideoContent')}
          hint="Turn on if this video promotes yourself, a third party, or both."
          checked={value.discloseContent}
          onChange={(v) => set({ discloseContent: v, ...(v ? {} : { yourBrand: false, brandedContent: false }) })}
        />
        {value.discloseContent && (
          <div className="ml-6 space-y-2">
            <Toggle label={t('ui.tiktokPublishOptions.yourBrand')} hint="You’re promoting yourself or your own business. Labelled “Promotional content”." checked={value.yourBrand} onChange={(v) => set({ yourBrand: v })} />
            <Toggle
              label={t('ui.tiktokPublishOptions.brandedContent')}
              hint="You’re promoting another brand or a third party. Labelled “Paid partnership”."
              checked={value.brandedContent}
              onChange={(v) => set({ brandedContent: v, ...(v && value.privacyLevel === 'SELF_ONLY' ? { privacyLevel: '' } : {}) })}
            />
          </div>
        )}
      </div>

      {c?.maxVideoPostDurationSec ? <p className="text-xs text-slate-500">Videos can be up to {Math.floor(c.maxVideoPostDurationSec / 60)} min {c.maxVideoPostDurationSec % 60}s for this account.</p> : null}
      <p className="text-xs text-slate-500">
        By posting, you agree to TikTok’s{' '}
        {value.brandedContent ? (
          <>
            <a className="underline" href="https://www.tiktok.com/legal/page/global/bc-policy/en" target="_blank" rel="noreferrer"><T k="ui.tiktokPublishOptions.brandedContentPolicy" /></a> and{' '}
          </>
        ) : null}
        <a className="underline" href="https://www.tiktok.com/legal/page/global/music-usage-confirmation/en" target="_blank" rel="noreferrer"><T k="ui.tiktokPublishOptions.musicUsageConfirmation" /></a>. After you post, it can take a few minutes for
        the video to appear on your TikTok profile.
      </p>
      {problem && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">{problem}</p>}
    </div>
  );
}
