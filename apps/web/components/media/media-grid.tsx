'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { type MediaAssetRecord } from '../../lib/api/media';
import { Badge, Button } from '@voxera/ui';
import { fmt } from '../../lib/i18n/format';

export interface MediaGridProps {
  assets: MediaAssetRecord[];
  selectedIds?: string[];
  onSelectAsset?: (asset: MediaAssetRecord) => void;
  onDeleteAsset?: (assetId: string) => void;
  viewMode?: 'grid' | 'list';
  selectable?: boolean;
}

export function MediaGrid({
  assets,
  selectedIds = [],
  onSelectAsset,
  onDeleteAsset,
  viewMode = 'grid',
  selectable = false,
}: MediaGridProps) {
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  if (viewMode === 'list') {
    return (
      <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
        {assets.map((asset) => {
          const isSelected = selectedIds.includes(asset._id);

          return (
            <div
              key={asset._id}
              onClick={() => onSelectAsset?.(asset)}
              className={`flex items-center justify-between p-3.5 transition ${
                selectable ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/60' : ''
              } ${isSelected ? 'bg-primary-50/50 dark:bg-primary-950/20' : ''}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                {selectable && (
                  <input
                    type="checkbox"
                    checked={isSelected}
                    onChange={() => onSelectAsset?.(asset)}
                    className="h-4 w-4 rounded border-slate-300 text-primary-600 focus:ring-primary-500"
                  />
                )}
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                  {asset.mediaType === 'video' ? (
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                    </svg>
                  ) : (
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  )}
                </div>
                <div className="flex flex-col min-w-0">
                  <span className="truncate text-xs font-semibold text-slate-900 dark:text-white">
                    {asset.originalFilename}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {formatBytes(asset.sizeBytes)} • {fmt.date(asset.createdAt)}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Badge variant={asset.processingStatus === 'ready' ? 'success' : 'warning'}>
                  {asset.processingStatus}
                </Badge>
                {onDeleteAsset && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDeleteAsset(asset._id);
                    }}
                    className="text-error-600 hover:bg-error-50 dark:hover:bg-error-950/40"
                  >
                    <T k="common.delete" />
                  </Button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    );
  }

  // Grid view (default)
  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
      {assets.map((asset) => {
        const isSelected = selectedIds.includes(asset._id);

        return (
          <div
            key={asset._id}
            onClick={() => onSelectAsset?.(asset)}
            className={`group relative flex flex-col overflow-hidden rounded-xl border bg-white shadow-xs transition ${
              selectable ? 'cursor-pointer hover:border-primary-500 hover:shadow-md' : ''
            } ${
              isSelected
                ? 'border-primary-600 ring-2 ring-primary-500/20 dark:border-primary-400'
                : 'border-slate-200 dark:border-slate-800 dark:bg-slate-900'
            }`}
          >
            {/* Thumbnail Box */}
            <div className="relative flex aspect-square w-full items-center justify-center bg-slate-100 dark:bg-slate-800">
              {asset.mediaType === 'video' ? (
                <div className="flex flex-col items-center gap-1 text-slate-400">
                  <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                  </svg>
                  <span className="text-[10px] uppercase font-bold tracking-wider"><T k="ui.mediaMediaGrid.video" /></span>
                </div>
              ) : (
                <div className="flex flex-col items-center gap-1 text-slate-400">
                  <svg className="h-8 w-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                  </svg>
                  <span className="text-[10px] uppercase font-bold tracking-wider"><T k="ui.mediaMediaGrid.image" /></span>
                </div>
              )}

              {/* Status pill overlay */}
              <div className="absolute top-2 right-2">
                <Badge variant={asset.processingStatus === 'ready' ? 'success' : 'warning'}>
                  {asset.processingStatus}
                </Badge>
              </div>

              {/* Selection Checkmark */}
              {selectable && isSelected && (
                <div className="absolute top-2 left-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary-600 text-white shadow-xs">
                  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                </div>
              )}
            </div>

            {/* Info footer */}
            <div className="flex flex-col p-2.5">
              <span className="truncate text-xs font-semibold text-slate-900 dark:text-white" title={asset.originalFilename}>
                {asset.originalFilename}
              </span>
              <span className="text-[10px] text-slate-400">
                {formatBytes(asset.sizeBytes)}
              </span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
