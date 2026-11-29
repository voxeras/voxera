import mongoose, { Schema, Document } from 'mongoose';

/**
 * A video trim waiting for, or done by, the worker. The worker downloads the source through a
 * signed URL, cuts it with ffmpeg and uploads the result to `resultStorageKey`.
 */
export interface IVideoEditJobDocument extends Document {
  organizationId: string;
  workspaceId: string;
  sourceAssetId: string;
  resultStorageKey: string;
  resultAssetId: string | null;
  startMs: number;
  endMs: number;
  status: 'queued' | 'processing' | 'done' | 'failed';
  attempts: number;
  lockedAt: Date | null;
  error: string | null;
  createdBy: string;
  createdAt: Date;
  updatedAt: Date;
}

const VideoEditJobSchema = new Schema<IVideoEditJobDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true },
    sourceAssetId: { type: String, required: true },
    resultStorageKey: { type: String, required: true },
    resultAssetId: { type: String, default: null },
    startMs: { type: Number, required: true, min: 0 },
    endMs: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ['queued', 'processing', 'done', 'failed'], default: 'queued' },
    attempts: { type: Number, default: 0 },
    lockedAt: { type: Date, default: null },
    error: { type: String, default: null },
    createdBy: { type: String, required: true },
  },
  { timestamps: true, collection: 'video_edit_jobs' }
);

VideoEditJobSchema.index({ status: 1, createdAt: 1 });

export const VideoEditJobModel = mongoose.model<IVideoEditJobDocument>('VideoEditJob', VideoEditJobSchema);
