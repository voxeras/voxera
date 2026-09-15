'use client';

import * as React from 'react';
import { useMediaList, useDeleteMedia } from '../../../lib/query/hooks/use-media';
import { MediaUploader } from '../../../components/media/media-uploader';
import { MediaGrid } from '../../../components/media/media-grid';
import { Button, Select, Spinner, EmptyState } from '@voxera/ui';

export default function MediaLibraryPage() {
  const [filterType, setFilterType] = React.useState('all');
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [showUploader, setShowUploader] = React.useState(false);

  const { data: assets = [], isLoading } = useMediaList({
    mediaType: filterType !== 'all' ? filterType : undefined,
  });

  const deleteMutation = useDeleteMedia();

  const handleDelete = async (assetId: string) => {
    if (confirm('Are you sure you want to delete this media asset?')) {
      await deleteMutation.mutateAsync(assetId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            Media Asset Management
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            Direct pre-signed cloud storage for brand images, reels, and video assets.
          </p>
        </div>

        <Button
          variant="default"
          size="sm"
          className="font-semibold shadow-xs"
          onClick={() => setShowUploader((prev) => !prev)}
        >
          {showUploader ? 'Close Uploader' : '+ Upload Media'}
        </Button>
      </div>

      {/* Conditional Direct Uploader */}
      {showUploader && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <MediaUploader
            onUploadComplete={() => {
              setShowUploader(false);
            }}
          />
        </div>
      )}

      {/* Filter and View Mode Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <Select
          value={filterType}
          onChange={(e) => setFilterType(e.target.value)}
          options={[
            { value: 'all', label: 'All File Types' },
            { value: 'image', label: 'Images Only' },
            { value: 'video', label: 'Videos Only' },
          ]}
          className="w-40"
        />

        <div className="flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-slate-800 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
              viewMode === 'grid'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className={`rounded-md px-2.5 py-1 text-xs font-semibold capitalize transition ${
              viewMode === 'list'
                ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
            }`}
          >
            List
          </button>
        </div>
      </div>

      {/* Grid or Empty / Loading State */}
      {isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : assets.length === 0 ? (
        <EmptyState
          title="No media assets found"
          description="Upload brand imagery and videos to use across your social campaigns."
          action={{
            label: 'Upload Media Asset',
            onClick: () => setShowUploader(true),
          }}
        />
      ) : (
        <MediaGrid
          assets={assets}
          viewMode={viewMode}
          onDeleteAsset={handleDelete}
        />
      )}
    </div>
  );
}
