import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { buildTrimArgs, ffmpegPath, parseFfmpegInfo, planTrim } from '../src/processors/media/video-trim';

describe('video trim planning', () => {
  it('reads duration and size from the ffmpeg banner', () => {
    const info = parseFfmpegInfo(
      '  Duration: 00:01:02.34, start: 0.000000, bitrate: 1200 kb/s\n  Stream #0:0[0x1](und): Video: h264 (High), yuv420p(progressive), 1920x1080 [SAR 1:1 DAR 16:9], 30 fps\n  Stream #0:1: Audio: aac'
    );
    expect(info).toEqual({ durationMs: 62340, width: 1920, height: 1080, hasVideo: true });
    expect(parseFfmpegInfo('Stream #0:0: Audio: mp3').hasVideo).toBe(false);
  });

  it('clamps the end to the real length and refuses a start past the end', () => {
    expect(planTrim({ startMs: 1000, endMs: 90_000, maxOutputMs: 900_000 }, 30_000)).toEqual({ startMs: 1000, lengthMs: 29_000 });
    expect(() => planTrim({ startMs: 40_000, endMs: 50_000, maxOutputMs: 900_000 }, 30_000)).toThrow(/Invalid trim/);
    expect(planTrim({ startMs: 0, endMs: 2_000_000, maxOutputMs: 900_000 }, null).lengthMs).toBe(900_000);
  });

  it('seeks before the input and keeps audio optional', () => {
    const args = buildTrimArgs('in', 'out.mp4', 1500, 2000);
    expect(args.slice(args.indexOf('-ss'), args.indexOf('-ss') + 4)).toEqual(['-ss', '1.500', '-i', 'in']);
    expect(args).toEqual(expect.arrayContaining(['-t', '2.000', '0:a:0?', '+faststart']));
  });
});

describe('video trim with the bundled ffmpeg', () => {
  it('cuts a generated clip to the requested length', () => {
    const bin = ffmpegPath();
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'voxera-trim-test-'));
    try {
      const src = path.join(dir, 'src.mp4');
      execFileSync(bin, ['-hide_banner', '-y', '-f', 'lavfi', '-i', 'testsrc=size=320x240:rate=25:duration=4', '-f', 'lavfi', '-i', 'sine=frequency=440:duration=4', '-shortest', '-c:v', 'libx264', '-c:a', 'aac', src], { stdio: 'ignore' });
      const out = path.join(dir, 'out.mp4');
      execFileSync(bin, buildTrimArgs(src, out, 1000, 2000), { stdio: 'ignore' });
      let banner = '';
      try {
        execFileSync(bin, ['-hide_banner', '-i', out], { stdio: ['ignore', 'ignore', 'pipe'] });
      } catch (err) {
        banner = String((err as { stderr?: Buffer }).stderr || '');
      }
      const info = parseFfmpegInfo(banner);
      expect(info.width).toBe(320);
      expect(Math.abs((info.durationMs || 0) - 2000)).toBeLessThan(150);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }, 30_000);
});
