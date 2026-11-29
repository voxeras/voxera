'use client';

import { T } from '@/components/i18n/t';
import * as React from 'react';
import { useUploadMedia } from '../../lib/query/hooks/use-media';
import { planUpgradeMessage } from '../../lib/billing/plan-error';
import { Progress } from '@voxera/ui';

export interface MediaUploaderProps {
  onUploadComplete?: (asset: any) => void;
  maxSizeBytes?: number;
  allowedTypes?: string[];
  className?: string;
}

export function MediaUploader({
  onUploadComplete,
  maxSizeBytes = 100 * 1024 * 1024, // 100MB default
  allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/quicktime'],
  className,
}: MediaUploaderProps) {
  const uploadMutation = useUploadMedia();
  const [dragActive, setDragActive] = React.useState(false);
  const [uploadProgress, setUploadProgress] = React.useState<number | null>(null);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);
  const fileInputRef = React.useRef<HTMLInputElement>(null);

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setErrorMessage(null);

    const file = files[0];
    if (file.size > maxSizeBytes) {
      setErrorMessage(`File size exceeds limit (${Math.round(maxSizeBytes / (1024 * 1024))}MB)`);
      return;
    }

    if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
      setErrorMessage(`Unsupported file type: ${file.type || 'unknown'}`);
      return;
    }

    try {
      setUploadProgress(0);
      const asset = await uploadMutation.mutateAsync({
        file,
        onProgress: (percent) => setUploadProgress(percent),
      });
      setUploadProgress(null);
      onUploadComplete?.(asset);
    } catch (err: any) {
      setUploadProgress(null);
      setErrorMessage(planUpgradeMessage(err, 'Upload failed'));
    }
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className={className}>
      <div
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed p-8 text-center transition cursor-pointer ${
          dragActive
            ? 'border-primary-500 bg-primary-50/50 dark:border-primary-400 dark:bg-primary-950/30'
            : 'border-slate-300 bg-slate-50/60 hover:border-slate-400 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-slate-600'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept={allowedTypes.join(',')}
          onChange={(e) => handleFiles(e.target.files)}
        />

        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
          <svg className="h-6 w-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
        </div>

        <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
          <T k="ui.mediaMediaUploader.clickToUploadOrDrag" />
        </h4>
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Images (PNG, JPG, GIF, WebP) or Videos (MP4, MOV) up to {Math.round(maxSizeBytes / (1024 * 1024))}<T k="ui.mediaAssetId.mb" />
        </p>

        {uploadProgress !== null && (
          <div className="mt-4 w-full max-w-xs space-y-1">
            <Progress value={uploadProgress} size="sm" variant="primary" showLabel />
          </div>
        )}

        {errorMessage && (
          <p className="mt-2 text-xs font-medium text-error-600 dark:text-error-400">
            {errorMessage}
          </p>
        )}
      </div>
    </div>
  );
}
