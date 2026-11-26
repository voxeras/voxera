'use client';

import { T } from '../../../components/i18n/t';

import * as React from 'react';
import { useMediaList, useDeleteMedia } from '../../../lib/query/hooks/use-media';
import { MediaUploader } from '../../../components/media/media-uploader';
import { MediaGrid } from '../../../components/media/media-grid';
import { Button, Select, Spinner, EmptyState, Input } from '@voxera/ui';
import { mediaApi } from '../../../lib/api/media';
import { usePlanRoom } from '../../../lib/billing/plan-room';
import { EMPTY_LIST } from '@/lib/query/empty';
import { QueryErrorState } from '@/components/feedback/query-error-state';
import { confirmAction } from '@/lib/feedback/notify';

export default function MediaLibraryPage() {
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
            Direct pre-signed cloud storage for brand images, reels, and video assets.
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
      {loadFailed ? (
        <QueryErrorState error={loadError} what="your media library" onRetry={() => retryLoad()} />
      ) : isLoading ? (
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

      <StudioAndCanva assets={assets} />
    </div>
  );
}

function StudioAndCanva({ assets }: { assets: Array<{ _id: string; url?: string; originalFilename: string; mediaType: string }> }) {
  const [sourceId, setSourceId] = React.useState('');
  const [caption, setCaption] = React.useState('');
  const [color, setColor] = React.useState('#6366f1');
  const [note, setNote] = React.useState<string | null>(null);
  const [exportUrl, setExportUrl] = React.useState('');
  const [canvaNote, setCanvaNote] = React.useState<string | null>(null);
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const images = assets.filter((asset) => asset.mediaType === 'image' && asset.url);

  React.useEffect(() => {
    mediaApi.canvaStatus().then((status) => setCanvaNote(status.note)).catch(() => undefined);
  }, []);

  const draw = (image: HTMLImageElement) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const size = 640;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scale = Math.max(size / image.width, size / image.height);
    const w = image.width * scale;
    const h = image.height * scale;
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, size, size);
    ctx.drawImage(image, (size - w) / 2, (size - h) / 2, w, h);
    if (caption.trim()) {
      ctx.fillStyle = color;
      ctx.fillRect(0, size - 72, size, 72);
      ctx.fillStyle = '#ffffff';
      ctx.font = '24px sans-serif';
      ctx.fillText(caption.trim().slice(0, 48), 16, size - 28);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold">Studio</h2>
        <p className="text-xs text-slate-500">Crop, caption, and brand color on an existing library image. Saves a new asset.</p>
        <select
          value={sourceId}
          onChange={(event) => setSourceId(event.target.value)}
          className="w-full rounded-lg border border-slate-300 p-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        >
          <option value="">Choose an image</option>
          {images.map((asset) => (
            <option key={asset._id} value={asset._id}>
              {asset.originalFilename}
            </option>
          ))}
        </select>
        <Input label="Caption" value={caption} onChange={(event) => setCaption(event.target.value)} />
        <label className="text-xs text-slate-500">
          Brand color
          <input type="color" value={color} onChange={(event) => setColor(event.target.value)} className="ml-2 align-middle" />
        </label>
        <canvas ref={canvasRef} className="max-w-full rounded-lg border border-slate-200" />
        <div className="flex gap-2">
          <Button
            size="sm"
            variant="outline"
            type="button"
            onClick={() => {
              const asset = images.find((item) => item._id === sourceId);
              if (!asset?.url) return;
              const image = new Image();
              image.crossOrigin = 'anonymous';
              image.onload = () => draw(image);
              image.src = asset.url;
            }}
          >
            Preview
          </Button>
          <Button
            size="sm"
            type="button"
            onClick={async () => {
              const canvas = canvasRef.current;
              if (!canvas) return;
              setNote(null);
              try {
                await mediaApi.studioSave({
                  dataUrl: canvas.toDataURL('image/png'),
                  filename: 'studio.png',
                  caption,
                });
                setNote('Saved as a new library asset.');
              } catch (err: any) {
                setNote(err.message || 'Studio did not save.');
              }
            }}
          >
            Save new asset
          </Button>
        </div>
        {note ? <p className="text-xs text-slate-500">{note}</p> : null}
      </div>
      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-sm font-bold">Canva import</h2>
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
          Connect Canva
        </Button>
        <Input label="Export URL" value={exportUrl} onChange={(event) => setExportUrl(event.target.value)} placeholder="https://" />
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
          Import export
        </Button>
      </div>
    </div>
  );
}
