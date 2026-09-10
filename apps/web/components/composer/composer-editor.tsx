'use client';

import * as React from 'react';
import { Textarea, Input, Button } from '@voxera/ui';
import { MediaPickerModal } from '../media/media-picker-modal';
import type { MediaAssetRecord } from '../../lib/api/media';

export interface ComposerEditorProps {
  title: string;
  onChangeTitle: (val: string) => void;
  text: string;
  onChangeText: (val: string) => void;
  attachedMedia: MediaAssetRecord[];
  onAddMedia: (assets: MediaAssetRecord[]) => void;
  onRemoveMedia: (assetId: string) => void;
  linkUrl: string;
  onChangeLinkUrl: (val: string) => void;
}

export function ComposerEditor({
  title,
  onChangeTitle,
  text,
  onChangeText,
  attachedMedia,
  onAddMedia,
  onRemoveMedia,
  linkUrl,
  onChangeLinkUrl,
}: ComposerEditorProps) {
  const [isMediaPickerOpen, setIsMediaPickerOpen] = React.useState(false);

  const insertHashtag = (tag: string) => {
    const space = text.length > 0 && !text.endsWith(' ') ? ' ' : '';
    onChangeText(`${text}${space}#${tag}`);
  };

  const sampleTags = ['socialmedia', 'marketing', 'voxera', 'growth', 'enterprise'];

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div>
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
          Universal Content Editor
        </h3>
        <p className="text-xs text-slate-500">
          Craft your core message. Platform variants will inherit this text unless overridden.
        </p>
      </div>

      <Input
        label="Internal Campaign / Post Title"
        placeholder="e.g. Q3 Product Launch Announcement"
        value={title}
        onChange={(e) => onChangeTitle(e.target.value)}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Post Body
          </label>
          <span className="text-[11px] text-slate-400">
            {text.length} characters
          </span>
        </div>
        <Textarea
          placeholder="What would you like to share with your audience?"
          rows={5}
          value={text}
          onChange={(e) => onChangeText(e.target.value)}
        />
      </div>

      {/* Quick Hashtag Suggestions */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        <span className="text-[11px] font-medium text-slate-400">Suggested tags:</span>
        {sampleTags.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => insertHashtag(tag)}
            className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-300 dark:hover:bg-slate-700"
          >
            #{tag}
          </button>
        ))}
      </div>

      {/* Link Attachment */}
      <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
        <Input
          label="Link Attachment (Optional)"
          placeholder="https://voxera.com/blog/announcement"
          value={linkUrl}
          onChange={(e) => onChangeLinkUrl(e.target.value)}
        />
      </div>

      {/* Media Attachments */}
      <div className="border-t border-slate-100 pt-3 dark:border-slate-800">
        <div className="mb-2 flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Attached Media ({attachedMedia.length})
          </span>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setIsMediaPickerOpen(true)}
            className="text-xs"
          >
            + Add Media
          </Button>
        </div>

        {attachedMedia.length > 0 ? (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">
            {attachedMedia.map((asset) => {
              const previewUrl = asset.thumbnailUrl || asset.url;
              return (
                <div
                  key={asset._id}
                  className="group relative flex aspect-video items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-2xs dark:border-slate-800"
                >
                  {previewUrl ? (
                    <img
                      src={previewUrl}
                      alt={asset.originalFilename}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center p-2 text-center text-slate-400">
                      <svg className="h-6 w-6 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                      </svg>
                      <span className="mt-1 text-[10px] truncate max-w-[100px]">{asset.originalFilename}</span>
                    </div>
                  )}

                  {/* Gradient Overlay & Filename */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 text-[10px] font-medium text-white truncate">
                    {asset.originalFilename}
                  </div>

                  {/* Remove Button */}
                  <button
                    type="button"
                    onClick={() => onRemoveMedia(asset._id)}
                    className="absolute top-1.5 right-1.5 rounded-full bg-slate-900/90 p-1 text-white opacity-0 transition group-hover:opacity-100 hover:bg-error-600 shadow-xs"
                    title="Remove media"
                  >
                    <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div
            onClick={() => setIsMediaPickerOpen(true)}
            className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 p-4 text-center hover:border-slate-300 dark:border-slate-800 dark:hover:border-slate-700"
          >
            <span className="text-xs text-slate-400">
              No media attached yet. Click to add images or videos.
            </span>
          </div>
        )}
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
