import { spawn } from 'child_process';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import https from 'https';
import os from 'os';
import path from 'path';
import { Readable } from 'stream';
import { pipeline } from 'stream/promises';
import type { Logger } from 'pino';
import { callInternalApi, internalWorkerSecret } from '../../shared/internal-api';

/** The ffmpeg binary: FFMPEG_PATH, else the one bundled by ffmpeg-static. */
export function ffmpegPath(): string {
  if (process.env.FFMPEG_PATH) return process.env.FFMPEG_PATH;
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const bundled = require('ffmpeg-static') as string | null;
  if (!bundled) throw new Error('ffmpeg is not available on this worker (set FFMPEG_PATH).');
  return bundled;
}

export interface VideoEditClaim {
  jobId: string;
  sourceUrl: string;
  sourceBytes: number;
  uploadUrl: string;
  uploadHeaders: Record<string, string>;
  startMs: number;
  endMs: number;
  maxOutputMs: number;
}

/** Duration and size from ffmpeg's banner ("Duration: 00:01:02.34", "Video: h264 ..., 1920x1080"). */
export function parseFfmpegInfo(stderr: string) {
  const d = /Duration:\s*(\d+):(\d{2}):(\d{2}(?:\.\d+)?)/.exec(stderr);
  const durationMs = d ? Math.round((Number(d[1]) * 3600 + Number(d[2]) * 60 + Number(d[3])) * 1000) : null;
  const v = /Stream #\d+:\d+[^\n]*Video:[^\n]*?\b(\d{2,5})x(\d{2,5})\b/.exec(stderr);
  return { durationMs, width: v ? Number(v[1]) : null, height: v ? Number(v[2]) : null, hasVideo: /Stream #\d+:\d+[^\n]*Video:/.test(stderr) };
}

const secs = (ms: number) => (ms / 1000).toFixed(3);

/**
 * Re-encodes so the cut lands on the exact frame (stream copy can only cut on keyframes), into
 * H.264/AAC MP4 with faststart, which every network accepts.
 */
export function buildTrimArgs(input: string, output: string, startMs: number, lengthMs: number) {
  return [
    '-hide_banner', '-y',
    '-ss', secs(startMs),
    '-i', input,
    '-t', secs(lengthMs),
    '-map', '0:v:0', '-map', '0:a:0?',
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '128k',
    '-movflags', '+faststart',
    output,
  ];
}

/** Clamp the requested range to the real length of the video. */
export function planTrim(claim: Pick<VideoEditClaim, 'startMs' | 'endMs' | 'maxOutputMs'>, durationMs: number | null) {
  const end = durationMs ? Math.min(claim.endMs, durationMs) : claim.endMs;
  const length = Math.min(end - claim.startMs, claim.maxOutputMs);
  if (durationMs && claim.startMs >= durationMs) throw new Error('Invalid trim: the start is past the end of the video.');
  if (length < 500) throw new Error('Invalid trim: less than half a second of video is left.');
  return { startMs: claim.startMs, lengthMs: length };
}

function run(bin: string, args: string[], timeoutMs: number): Promise<{ code: number | null; stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk: Buffer) => {
      // Keep the start (banner with duration) and the end (errors); drop progress in between.
      stderr = stderr.length < 20_000 ? stderr + chunk.toString() : stderr.slice(0, 10_000) + chunk.toString().slice(-10_000);
    });
    const timer = setTimeout(() => child.kill('SIGKILL'), timeoutMs);
    child.on('error', (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on('close', (code) => {
      clearTimeout(timer);
      resolve({ code, stderr });
    });
  });
}

async function download(url: string, file: string, maxBytes: number) {
  const res = await fetch(url, { signal: AbortSignal.timeout(10 * 60_000) });
  if (!res.ok || !res.body) throw new Error(`Couldn’t download the original video (HTTP ${res.status}).`);
  let seen = 0;
  const body = Readable.fromWeb(res.body as never);
  body.on('data', (chunk: Buffer) => {
    seen += chunk.length;
    if (seen > maxBytes) body.destroy(new Error('Invalid video: larger than the size limit.'));
  });
  await pipeline(body, fs.createWriteStream(file));
}

/** Streams a file to a presigned PUT URL with an explicit length (S3 rejects chunked uploads). */
function upload(url: string, file: string, headers: Record<string, string>): Promise<void> {
  const size = fs.statSync(file).size;
  const target = new URL(url);
  const lib = target.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req = lib.request(target, { method: 'PUT', headers: { ...headers, 'Content-Length': String(size) }, timeout: 10 * 60_000 }, (res) => {
      res.resume();
      res.on('end', () => (res.statusCode && res.statusCode < 300 ? resolve() : reject(new Error(`Upload of the trimmed video failed (HTTP ${res.statusCode}).`))));
    });
    req.on('error', reject);
    req.on('timeout', () => req.destroy(new Error('Upload of the trimmed video timed out.')));
    fs.createReadStream(file).on('error', reject).pipe(req);
  });
}

async function sha256(file: string) {
  const hash = crypto.createHash('sha256');
  await pipeline(fs.createReadStream(file), hash);
  return hash.digest('hex');
}

const api = () => ({ apiUrl: process.env.API_URL || process.env.INTERNAL_API_URL || 'http://localhost:4000', secret: internalWorkerSecret() });

/** Claims and processes one trim. Returns false when the queue is empty. */
export async function processNextVideoEdit(logger: Logger): Promise<boolean> {
  const claim = await callInternalApi<VideoEditClaim | null>('/api/v1/internal/media/video-edits/claim', api());
  if (!claim) return false;
  const dir = await fs.promises.mkdtemp(path.join(os.tmpdir(), 'voxera-trim-'));
  const input = path.join(dir, 'source');
  const output = path.join(dir, 'trimmed.mp4');
  try {
    const bin = ffmpegPath();
    await download(claim.sourceUrl, input, Math.max(claim.sourceBytes * 1.1, 10 * 1024 * 1024));
    const probe = await run(bin, ['-hide_banner', '-i', input], 60_000);
    const info = parseFfmpegInfo(probe.stderr);
    if (!info.hasVideo) throw new Error('Invalid video: no video stream found.');
    const plan = planTrim(claim, info.durationMs);
    const result = await run(bin, buildTrimArgs(input, output, plan.startMs, plan.lengthMs), 15 * 60_000);
    if (result.code !== 0 || !fs.existsSync(output)) {
      const last = result.stderr.trim().split('\n').slice(-1)[0] || 'ffmpeg failed';
      throw new Error(`The video couldn’t be trimmed: ${last.slice(0, 200)}`);
    }
    await upload(claim.uploadUrl, output, claim.uploadHeaders);
    await callInternalApi(`/api/v1/internal/media/video-edits/${claim.jobId}/complete`, {
      ...api(),
      body: {
        ok: true,
        sizeBytes: fs.statSync(output).size,
        durationMs: plan.lengthMs,
        width: info.width,
        height: info.height,
        checksum: await sha256(output),
      },
    });
    logger.info({ jobId: claim.jobId, lengthMs: plan.lengthMs }, 'Video trimmed');
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    logger.warn({ jobId: claim.jobId, err: message }, 'Video trim failed');
    await callInternalApi(`/api/v1/internal/media/video-edits/${claim.jobId}/complete`, { ...api(), body: { ok: false, error: message } }).catch(() => undefined);
  } finally {
    await fs.promises.rm(dir, { recursive: true, force: true }).catch(() => undefined);
  }
  return true;
}
