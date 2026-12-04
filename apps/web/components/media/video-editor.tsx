'use client';

import * as React from 'react';
import { Button } from '@voxera/ui';
import { mediaApi, type MediaAssetRecord } from '../../lib/api/media';
import { T } from '../i18n/t';
import { useI18n } from '../../lib/i18n/provider';

/** The cover chosen for a video, relative to the (possibly trimmed) video's start. */
export interface VideoCover {
  videoAssetId: string;
  timeMs: number;
  /** JPEG of the frame, for networks that take an image (YouTube). Missing if the frame couldn't be read. */
  imageUrl: string | null;
}

// Videos bigger than this play from their URL instead of being loaded into memory, so the
// frame can't be read back for a cover image (the offset still works).
const IN_MEMORY_LIMIT = 300 * 1024 * 1024;
const POLL_MS = 3000;
const MAX_WAIT_MS = 15 * 60_000;

export function formatClock(ms: number) {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, '0')}`;
}

/** Clamp the trim range and the cover so they always make sense together. */
export function normalizeRange(start: number, end: number, cover: number, duration: number) {
  const s = Math.min(Math.max(0, start), Math.max(0, duration - 1000));
  const e = Math.max(Math.min(end, duration), s + 1000);
  const c = Math.min(Math.max(cover, s), e);
  return { start: s, end: e, cover: c };
}

function captureFrame(video: HTMLVideoElement): string | null {
  try {
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1280 / Math.max(video.videoWidth, 1));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext('2d')!.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/jpeg', 0.9);
  } catch {
    return null; // cross-origin video: the canvas is tainted
  }
}

function seek(video: HTMLVideoElement, ms: number) {
  return new Promise<void>((resolve) => {
    const done = () => {
      video.removeEventListener('seeked', done);
      resolve();
    };
    video.addEventListener('seeked', done);
    video.currentTime = ms / 1000;
  });
}

/**
 * Trim a video and pick its cover frame. Trimming runs on the server and saves a new video
 * (the original is kept); the cover goes with the post.
 */
export function VideoEditor({
  asset,
  onClose,
  onSaved,
}: {
  asset: MediaAssetRecord;
  onClose: () => void;
  onSaved: (result: { asset: MediaAssetRecord; cover: VideoCover | null }) => void;
}) {
  const { t } = useI18n();
  const videoRef = React.useRef<HTMLVideoElement>(null);
  const [src, setSrc] = React.useState<string | null>(null);
  const [frameReadable, setFrameReadable] = React.useState(true);
  const [duration, setDuration] = React.useState(0);
  const [range, setRange] = React.useState({ start: 0, end: 0, cover: 0 });
  const [coverPreview, setCoverPreview] = React.useState<string | null>(null);
  const [useCover, setUseCover] = React.useState(false);
  const [status, setStatus] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  const cancelled = React.useRef(false);

  React.useEffect(() => {
    cancelled.current = false;
    let url: string | null = null;
    if (asset.sizeBytes > IN_MEMORY_LIMIT && asset.url) {
      setFrameReadable(false);
      setSrc(asset.url);
    } else {
      mediaApi
        .content(asset._id)
        .then((blob) => {
          url = URL.createObjectURL(blob);
          if (!cancelled.current) setSrc(url);
        })
        .catch(() => !cancelled.current && setError('We couldn’t open this video. Try again, or upload it again.'));
    }
    return () => {
      cancelled.current = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [asset._id, asset.sizeBytes, asset.url]);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && !busy && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [busy, onClose]);

  const playhead = () => Math.round((videoRef.current?.currentTime || 0) * 1000);
  const update = (patch: Partial<typeof range>) => setRange((r) => normalizeRange(patch.start ?? r.start, patch.end ?? r.end, patch.cover ?? r.cover, duration));

  const pickCover = async () => {
    const video = videoRef.current;
    if (!video) return;
    const ms = Math.min(Math.max(playhead(), range.start), range.end);
    update({ cover: ms });
    setUseCover(true);
    if (frameReadable) {
      await seek(video, ms);
      setCoverPreview(captureFrame(video));
    }
  };

  const trimmed = duration > 0 && (range.start > 50 || range.end < duration - 50);

  const save = async () => {
    setBusy(true);
    setError(null);
    try {
      let result = asset;
      if (trimmed) {
        setStatus('Trimming… this can take a minute for long videos.');
        let job = await mediaApi.trim(asset._id, { startMs: Math.round(range.start), endMs: Math.round(range.end) });
        const started = Date.now();
        while (job.status === 'queued' || job.status === 'processing') {
          if (cancelled.current) return;
          if (Date.now() - started > MAX_WAIT_MS) throw new Error('Trimming is taking longer than usual. The trimmed video will appear in Media when it’s ready.');
          await new Promise((r) => setTimeout(r, POLL_MS));
          const next = await mediaApi.videoEdit(job.id);
          job = next;
          if (next.status === 'done' && next.asset) result = next.asset;
          setStatus(next.status === 'queued' ? 'Waiting for a free slot…' : 'Trimming…');
        }
        if (job.status === 'failed') throw new Error(job.error || 'The video couldn’t be trimmed.');
      }
      let cover: VideoCover | null = null;
      if (useCover) {
        const timeMs = Math.round(range.cover - (trimmed ? range.start : 0));
        let imageUrl: string | null = null;
        if (coverPreview) {
          setStatus('Saving the cover image…');
          const base = asset.originalFilename.replace(/\.[^.]+$/, '') || 'video';
          const image = await mediaApi.studioSave({ dataUrl: coverPreview, filename: `${base}-cover.jpg` }).catch(() => null);
          imageUrl = image?.url || null;
        }
        cover = { videoAssetId: result._id, timeMs, imageUrl };
      }
      onSaved({ asset: result, cover });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setStatus(null);
      setBusy(false);
    }
  };

  const pct = (ms: number) => (duration ? `${(ms / duration) * 100}%` : '0%');

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-slate-950/70 p-4" role="dialog" aria-modal="true" aria-label={t('video.edit')}>
      <div className="max-h-full w-full max-w-3xl space-y-4 overflow-y-auto rounded-2xl bg-card p-5 shadow-xl">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-ink"><T k="video.title" /></h2>
          <Button size="sm" variant="ghost" onClick={onClose} disabled={busy}>
            <T k="common.close" />
          </Button>
        </div>

        {error ? <p className="rounded-xl bg-red-50 p-3 text-sm text-red-700 dark:bg-red-950/40 dark:text-red-300">{error}</p> : null}

        {src ? (
          <video
            ref={videoRef}
            src={src}
            controls
            playsInline
            preload="metadata"
            className="max-h-[50vh] w-full rounded-xl bg-black"
            onLoadedMetadata={(e) => {
              const ms = Math.round(e.currentTarget.duration * 1000);
              if (Number.isFinite(ms) && ms > 0) {
                setDuration(ms);
                setRange({ start: 0, end: ms, cover: 0 });
              }
            }}
          />
        ) : !error ? (
          <p className="py-16 text-center text-sm text-slate-500"><T k="video.loading" /></p>
        ) : null}

        {duration > 0 ? (
          <>
            <div className="relative h-3 rounded-full bg-slate-200 dark:bg-slate-800" aria-hidden="true">
              <div className="absolute inset-y-0 rounded-full bg-indigo-500/70" style={{ left: pct(range.start), width: `calc(${pct(range.end)} - ${pct(range.start)})` }} />
              {useCover ? <div className="absolute -top-1 h-5 w-1 rounded bg-amber-500" style={{ left: pct(range.cover) }} /> : null}
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs">
                <span className="flex justify-between text-slate-500">
                  {t('video.start')} <span className="tabular-nums">{formatClock(range.start)}</span>
                </span>
                <input type="range" className="w-full" min={0} max={duration} step={100} value={range.start} onChange={(e) => update({ start: Number(e.target.value) })} />
              </label>
              <label className="block text-xs">
                <span className="flex justify-between text-slate-500">
                  {t('video.end')} <span className="tabular-nums">{formatClock(range.end)}</span>
                </span>
                <input type="range" className="w-full" min={0} max={duration} step={100} value={range.end} onChange={(e) => update({ end: Number(e.target.value) })} />
              </label>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => update({ start: playhead() })}>
                <T k="video.startAtPlayhead" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => update({ end: playhead() })}>
                <T k="video.endAtPlayhead" />
              </Button>
              <Button size="sm" variant="outline" onClick={() => void pickCover()}>
                <T k="video.useFrame" />
              </Button>
              <span className="self-center text-xs text-slate-500">
                {t('video.keeps', { kept: formatClock(range.end - range.start), total: formatClock(duration) })}
              </span>
            </div>
            {useCover ? (
              <div className="flex items-center gap-3 rounded-xl border border-line p-3 text-xs">
                {coverPreview ? <img src={coverPreview} alt={t('videoEditor.chosenCoverFrame')} className="h-16 rounded-lg" /> : null}
                <div className="flex-1">
                  <p className="font-semibold"><T k="ui.mediaVideoEditor.coverAt" />{' '}{formatClock(range.cover)}</p>
                  <p className="text-slate-500">
                    Used for Instagram Reels and TikTok{coverPreview ? ', and as the YouTube thumbnail (verified channels only)' : ''}.
                    {!frameReadable ? ' This video is too large to make a thumbnail image from in the browser.' : ''}
                  </p>
                </div>
                <Button size="sm" variant="ghost" onClick={() => (setUseCover(false), setCoverPreview(null))}>
                  <T k="common.remove" />
                </Button>
              </div>
            ) : null}
          </>
        ) : null}

        <div className="flex items-center justify-end gap-2">
          {status ? <span className="text-xs text-slate-500" role="status">{status}</span> : null}
          <Button size="sm" variant="ghost" onClick={onClose} disabled={busy}>
            <T k="feedback.cancel" />
          </Button>
          <Button size="sm" variant="primary" onClick={() => void save()} isLoading={busy} disabled={!duration || (!trimmed && !useCover)}>
            {trimmed ? t('video.saveTrimmed') : t('video.useCover')}
          </Button>
        </div>
      </div>
    </div>
  );
}
