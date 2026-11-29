'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useMediaAsset, useDeleteMedia } from '../../../../lib/query/hooks/use-media';
import { Button, Spinner, Badge } from '@voxera/ui';
import { confirmAction } from '@/lib/feedback/notify';
import { fmt } from '../../../../lib/i18n/format';

export default function MediaDetailPage() {
  const params = useParams();
  const router = useRouter();
  const assetId = params.assetId as string;

  const { data: asset, isLoading } = useMediaAsset(assetId);
  const deleteMutation = useDeleteMedia();

  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center">
        <Spinner size="lg" color="primary" />
      </div>
    );
  }

  if (!asset) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-lg font-semibold tracking-tight text-slate-900 dark:text-white"><T k="ui.mediaAssetId.mediaAssetNotFound" /></h2>
        <Button variant="outline" size="sm" className="mt-4" onClick={() => router.push('/media')}>
          <T k="ui.mediaAssetId.returnToMediaLibrary" />
        </Button>
      </div>
    );
  }

  const handleDelete = async () => {
    if ((await confirmAction('Delete this asset permanently?'))) {
      await deleteMutation.mutateAsync(assetId);
      router.push('/media');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => router.push('/media')}>
            ← Back
          </Button>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white truncate max-w-md">
            {asset.originalFilename}
          </h1>
        </div>

        <Button variant="danger" size="sm" onClick={handleDelete}>
          <T k="ui.mediaAssetId.deleteAsset" />
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* Preview Frame */}
        <div className="flex aspect-video items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
          {asset.mediaType === 'image' && (asset.url || asset.thumbnailUrl) ? (
            <img src={asset.url || asset.thumbnailUrl} alt={asset.originalFilename} className="h-full w-full object-contain" />
          ) : (
            <span className="text-sm font-semibold text-slate-400 capitalize">{asset.mediaType}{' '}<T k="ui.mediaAssetId.asset" /></span>
          )}
        </div>

        {/* Metadata Details */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-xs font-bold uppercase tracking-wider text-slate-400">
            <T k="ui.mediaAssetId.assetMetadata" />
          </h3>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-500"><T k="ui.mediaAssetId.mimeType" /></span>
              <span className="font-mono text-slate-800 dark:text-slate-200">{asset.mimeType}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500"><T k="ui.mediaAssetId.fileSize" /></span>
              <span className="text-slate-800 dark:text-slate-200">{(asset.sizeBytes / (1024 * 1024)).toFixed(2)}{' '}<T k="ui.mediaAssetId.mb" /></span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500"><T k="int.status" /></span>
              <Badge variant={asset.processingStatus === 'ready' ? 'success' : 'warning'} size="sm">
                {asset.processingStatus}
              </Badge>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500"><T k="ui.mediaAssetId.uploaded" /></span>
              <span className="text-slate-700 dark:text-slate-300">{fmt.dateTime(asset.createdAt)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
