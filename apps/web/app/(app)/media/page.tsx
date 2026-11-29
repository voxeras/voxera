'use client';

import { useI18n } from '@/lib/i18n/provider';
import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useMediaList, useDeleteMedia } from '../../../lib/query/hooks/use-media';
import { MediaUploader } from '../../../components/media/media-uploader';
import { MediaGrid } from '../../../components/media/media-grid';
import { Button, Select, Spinner, EmptyState, Input } from '@voxera/ui';
import { mediaApi, type MediaAssetRecord } from '../../../lib/api/media';
import { ImageEditor } from '../../../components/media/image-editor';
import { AiImageGenerator } from '../../../components/media/ai-image-generator';
import { useBrandKit } from '../../../lib/query/hooks/use-organizations';
import { useQueryClient } from '@tanstack/react-query';
import { usePlanRoom } from '../../../lib/billing/plan-room';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { confirmAction } from '@/lib/feedback/notify';

export default function MediaLibraryPage() {
  const { t } = useI18n();
  const [filterType, setFilterType] = React.useState('all');
  const [viewMode, setViewMode] = React.useState<'grid' | 'list'>('grid');
  const [showUploader, setShowUploader] = React.useState(false);
  const { full } = usePlanRoom();

  const { data: assets = EMPTY_LIST, isLoading, isError: loadFailed, error: loadError, refetch: retryLoad } = useMediaList({
    mediaType: filterType !== 'all' ? filterType : undefined,
  });

  const deleteMutation = useDeleteMedia();

  const handleDelete = async (assetId: string) => {
    if ((await confirmAction('Are you sure you want to delete this media asset?'))) {
      await deleteMutation.mutateAsync(assetId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white">
            <T k="pages.media" />
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-500 dark:text-slate-400">
            <T k="ui.media.directPreSignedCloudStorage" />
          </p>
        </div>

        <Button
          variant="default"
          size="sm"
          className="font-semibold shadow-xs"
          disabled={full.storage}
          title={full.storage ? 'Storage for your plan is full. Upgrade to upload more.' : undefined}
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
            <T k="ui.media.grid" />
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
            <T k="ui.media.list" />
          </button>
        </div>
      </div>

      {/* Grid or Empty / Loading State */}
      {loadFailed ? (
        <QueryErrorState error={loadError} what="your media library" onRetry={() => retryLoad()} />
      ) : isLoading ? (
        <div className="flex h-64 items-center justify-center rounded-2xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          <Spinner size="lg" color="primary" />
        </div>
      ) : assets.length === 0 ? (
        <EmptyState
          title={t('ui.media.noMediaAssetsFound')}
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

      <StudioAndCanva assets={assets} />
    </div>
  );
}

function StudioAndCanva({ assets }: { assets: MediaAssetRecord[] }) {
  const { t } = useI18n();
  const [sourceId, setSourceId] = React.useState('');
  const [editing, setEditing] = React.useState<MediaAssetRecord | null>(null);
  const [generating, setGenerating] = React.useState(false);
  const [exportUrl, setExportUrl] = React.useState('');
  const [canvaNote, setCanvaNote] = React.useState<string | null>(null);
  const brandKit = useBrandKit();
  const queryClient = useQueryClient();
  const images = assets.filter((asset) => asset.mediaType === 'image');

  React.useEffect(() => {
    mediaApi.canvaStatus().then((status) => setCanvaNote(status.note)).catch(() => undefined);
  }, []);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold"><T k="ui.media.imageEditor" /></h2>
        <p className="text-xs text-slate-500">
          <T k="ui.media.cropForEachNetworkAdjust" />
        </p>
        <select
          value={sourceId}
          onChange={(event) => setSourceId(event.target.value)}
          aria-label={t('ui.media.imageToEdit')}
          className="w-full rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value=""><T k="ui.media.chooseAnImage" /></option>
          {images.map((asset) => (
            <option key={asset._id} value={asset._id}>
              {asset.originalFilename}
            </option>
          ))}
        </select>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" type="button" disabled={!sourceId} onClick={() => setEditing(images.find((a) => a._id === sourceId) || null)}>
            <T k="ui.media.openEditor" />
          </Button>
          <Button size="sm" variant="outline" type="button" onClick={() => setGenerating(true)}>
            <T k="ui.media.generateWithAi" />
          </Button>
        </div>
        {generating ? (
          <AiImageGenerator
            onClose={() => {
              setGenerating(false);
              queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('media') });
            }}
          />
        ) : null}
        {editing ? (
          <ImageEditor
            asset={editing}
            brandKit={brandKit}
            onClose={() => setEditing(null)}
            onSaved={() => {
              setEditing(null);
              queryClient.invalidateQueries({ predicate: (q) => q.queryKey.includes('media') });
            }}
          />
        ) : null}
      </div>
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold"><T k="ui.media.canvaImport" /></h2>
        {canvaNote ? <p className="text-xs text-slate-500">{canvaNote}</p> : null}
        <Button
          size="sm"
          variant="outline"
          type="button"
          onClick={async () => {
            try {
              const result = await mediaApi.canvaConnect();
              window.location.href = result.authorizationUrl;
            } catch (err: any) {
              setCanvaNote(err.message || 'Canva Connect is not configured.');
            }
          }}
        >
          <T k="ui.media.connectCanva" />
        </Button>
        <Input label={t('ui.media.exportUrl')} value={exportUrl} onChange={(event) => setExportUrl(event.target.value)} placeholder="https://" />
        <Button
          size="sm"
          type="button"
          onClick={async () => {
            try {
              await mediaApi.canvaImport(exportUrl.trim());
              setCanvaNote('Imported into the media library.');
            } catch (err: any) {
              setCanvaNote(err.message || 'Canva did not import that export.');
            }
          }}
        >
          <T k="ui.media.importExport" />
        </Button>
      </div>
    </div>
  );
}
