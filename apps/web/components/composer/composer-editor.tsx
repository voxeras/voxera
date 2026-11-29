'use client';

import { T } from '@/components/i18n/t';
import { useI18n } from '@/lib/i18n/provider';
import * as React from 'react';
import { MediaPickerModal } from '../media/media-picker-modal';
import type { MediaAssetRecord } from '../../lib/api/media';
import { providerCharLimit, providerLabel } from './provider-meta';

const EMOJIS = ['😀', '🔥', '✨', '❤️', '🙌', '🎉', '📈', '💡', '✅', '🙏'];

export interface ComposerEditorProps {
  title: string;
  onChangeTitle: (val: string) => void;
  text: string;
  onChangeText: (val: string) => void;
  attachedMedia: MediaAssetRecord[];
  onAddMedia: (assets: MediaAssetRecord[]) => void;
  onRemoveMedia: (assetId: string) => void;
  /** Opens the image editor for an attached image. */
  onEditMedia?: (assetId: string) => void;
  linkUrl: string;
  onChangeLinkUrl: (val: string) => void;
  selectedProviders: string[];
  activeTab: string;
  onResetVariant?: () => void;
  isCustomized?: boolean;
}

export function ComposerEditor({
  title,
  onChangeTitle,
  text,
  onChangeText,
  attachedMedia,
  onAddMedia,
  onRemoveMedia,
  onEditMedia,
  linkUrl,
  onChangeLinkUrl,
  selectedProviders,
  activeTab,
  onResetVariant,
  isCustomized,
}: ComposerEditorProps) {
  const { t } = useI18n();
  const [isMediaPickerOpen, setIsMediaPickerOpen] = React.useState(false);
  const [showLink, setShowLink] = React.useState(Boolean(linkUrl));
  const [showEmoji, setShowEmoji] = React.useState(false);
  const [showTitle, setShowTitle] = React.useState(Boolean(title));
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  const insertAtCursor = (snippet: string) => {
    const el = textareaRef.current;
    if (!el) {
      onChangeText(`${text}${snippet}`);
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const next = `${text.slice(0, start)}${snippet}${text.slice(end)}`;
    onChangeText(next);
    requestAnimationFrame(() => {
      el.focus();
      const pos = start + snippet.length;
      el.setSelectionRange(pos, pos);
    });
  };

  const limits = selectedProviders.map((provider) => {
    const limit = providerCharLimit(provider);
    return { provider, limit, remaining: limit - text.length, over: text.length > limit };
  });
  const tightest = limits.reduce<(typeof limits)[0] | null>(
    (min, item) => (!min || item.remaining < min.remaining ? item : min),
    null
  );

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex items-center justify-between px-1 pb-2">
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          {activeTab === 'all' ? 'Your post' : `${providerLabel(activeTab)} copy`}
        </p>
        {activeTab !== 'all' && isCustomized && onResetVariant ? (
          <button type="button" onClick={onResetVariant} className="text-xs font-medium text-indigo-600 hover:text-indigo-500">
            <T k="ui.composerComposerEditor.resetToOriginal" />
          </button>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {showTitle ? (
          <input
            value={title}
            onChange={(e) => onChangeTitle(e.target.value)}
            placeholder={t('ui.composerComposerEditor.postTitleYoutubeInternal')}
            className="border-b border-slate-100 bg-transparent px-4 py-2.5 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none dark:border-slate-800 dark:text-white"
          />
        ) : null}

        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
          placeholder={t('ui.composerComposerEditor.writeSomething')}
          className="min-h-[180px] flex-1 resize-none bg-transparent px-4 py-3 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-white"
        />

        {attachedMedia.length > 0 ? (
          <div className="flex gap-2 overflow-x-auto px-4 pb-3">
            {attachedMedia.map((asset) => {
              const previewUrl = asset.thumbnailUrl || asset.url;
              return (
                <div key={asset._id} className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-slate-100">
                  {previewUrl ? (
                    <img src={previewUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full items-center justify-center text-[10px] text-slate-400"><T k="ui.composerComposerEditor.file" /></div>
                  )}
                  {onEditMedia && (asset.mediaType === 'image' || asset.mediaType === 'video') ? (
                    <button
                      type="button"
                      onClick={() => onEditMedia(asset._id)}
                      className="absolute bottom-1 left-1 rounded-md bg-black/70 px-1.5 py-0.5 text-[10px] font-semibold text-white opacity-0 focus:opacity-100 group-hover:opacity-100"
                    >
                      <T k="common.edit" />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => onRemoveMedia(asset._id)}
                    className="absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-black/70 text-xs text-white opacity-0 group-hover:opacity-100"
                    aria-label={t('ui.composerComposerEditor.removeMedia')}
                  >
                    ×
                  </button>
                </div>
              );
            })}
          </div>
        ) : null}

        {showLink ? (
          <div className="border-t border-slate-100 px-4 py-2 dark:border-slate-800">
            <input
              value={linkUrl}
              onChange={(e) => onChangeLinkUrl(e.target.value)}
              placeholder={t('composer.linkPlaceholder')}
              className="w-full bg-transparent text-sm text-slate-700 placeholder:text-slate-400 focus:outline-none dark:text-slate-200"
            />
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-3 py-2 dark:border-slate-800">
          <div className="relative flex items-center gap-0.5">
            <ToolbarIcon label={t('ui.composerComposerEditor.addMedia')} onClick={() => setIsMediaPickerOpen(true)}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </ToolbarIcon>
            <ToolbarIcon label={t('ui.workspacesWorkspaceIdSettings.addLink')} onClick={() => setShowLink((v) => !v)}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M13.828 10.172a4 4 0 00-5.656 0l-4 4a4 4 0 105.656 5.656l1.102-1.101m-.758-4.899a4 4 0 005.656 0l4-4a4 4 0 00-5.656-5.656l-1.1 1.1" />
            </ToolbarIcon>
            <ToolbarIcon
              label={t('ui.composerComposerEditor.addHashtag')}
              onClick={() => insertAtCursor(text && !text.endsWith(' ') ? ' #' : '#')}
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M7 20l4-16m2 16l4-16M6 9h14M4 15h14" />
            </ToolbarIcon>
            <ToolbarIcon label={t('ui.composerComposerEditor.emoji')} onClick={() => setShowEmoji((v) => !v)}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M14.828 14.828a4 4 0 01-5.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </ToolbarIcon>
            <ToolbarIcon label={t('ui.composerComposerEditor.postTitle')} onClick={() => setShowTitle((v) => !v)}>
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h10M4 18h7" />
            </ToolbarIcon>
            {showEmoji ? (
              <div className="absolute bottom-10 left-0 z-20 flex gap-1 rounded-xl border border-slate-200 bg-white p-2 shadow-card dark:border-slate-700 dark:bg-slate-900">
                {EMOJIS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    className="h-8 w-8 rounded-lg text-lg hover:bg-slate-100 dark:hover:bg-slate-800"
                    onClick={() => {
                      insertAtCursor(emoji);
                      setShowEmoji(false);
                    }}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
            ) : null}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {limits.length === 0 ? (
              <span className="text-xs text-slate-400">{text.length} characters</span>
            ) : (
              limits.map((item) => (
                <span
                  key={item.provider}
                  className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                    item.over
                      ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                  }`}
                >
                  {providerLabel(item.provider)} {item.remaining}
                </span>
              ))
            )}
            {tightest?.over ? (
              <span className="text-[11px] font-medium text-rose-600"><T k="ui.composerComposerEditor.overLimit" /></span>
            ) : null}
          </div>
        </div>
      </div>

      <MediaPickerModal
        isOpen={isMediaPickerOpen}
        onClose={() => setIsMediaPickerOpen(false)}
        onSelect={onAddMedia}
        selectedAssetIds={attachedMedia.map((a) => a._id)}
      />
    </div>
  );
}

function ToolbarIcon({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:hover:bg-slate-800 dark:hover:text-white"
    >
      <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        {children}
      </svg>
    </button>
  );
}
