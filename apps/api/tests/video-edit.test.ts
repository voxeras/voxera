import { VideoEditService } from '../src/modules/media/video-edit.service';
import { MediaAssetModel } from '@voxera/db/models/media-asset.model';
import { VideoEditJobModel } from '@voxera/db/models/video-edit-job.model';
import { storageService } from '../src/common/services/storage.service';
import { entitlementService } from '../src/modules/billing/entitlement.service';

const scope = { organizationId: 'org', workspaceId: 'ws' };
const video = { _id: 'v1', mediaType: 'video', sizeBytes: 100_000_000, durationSeconds: 60, originalFilename: 'launch.mov', storageKey: 'k/launch.mov' };

describe('video trims', () => {
  beforeEach(() => {
    jest.restoreAllMocks();
    jest.spyOn(storageService, 'isConfigured').mockReturnValue(true);
    jest.spyOn(storageService, 'generateStorageKey').mockReturnValue('org/ws/launch-trimmed.mp4');
    jest.spyOn(entitlementService, 'assertStorage').mockResolvedValue(undefined);
    jest.spyOn(VideoEditJobModel, 'countDocuments').mockResolvedValue(0 as never);
  });

  it('queues a trim and reserves storage for the trimmed share only', async () => {
    jest.spyOn(MediaAssetModel, 'findOne').mockResolvedValue(video as never);
    const create = jest.spyOn(VideoEditJobModel, 'create').mockImplementation((async (doc: any) => ({ _id: 'j1', status: 'queued', ...doc })) as never);
    const job = await new VideoEditService().requestTrim(scope, 'u1', 'v1', { startMs: 10_000, endMs: 25_000 });
    expect(job).toMatchObject({ id: 'j1', status: 'queued', startMs: 10_000, endMs: 25_000 });
    expect((create.mock.calls[0][0] as any).resultStorageKey).toBe('org/ws/launch-trimmed.mp4');
    expect(entitlementService.assertStorage).toHaveBeenCalledWith('org', 25_000_000);
  });

  it('refuses images, too-short and too-long trims, and a start past the end', async () => {
    const svc = new VideoEditService();
    jest.spyOn(MediaAssetModel, 'findOne').mockResolvedValue({ ...video, mediaType: 'image' } as never);
    await expect(svc.requestTrim(scope, 'u', 'v1', { startMs: 0, endMs: 5000 })).rejects.toThrow(/Only videos/);
    (MediaAssetModel.findOne as jest.Mock).mockResolvedValue(video);
    await expect(svc.requestTrim(scope, 'u', 'v1', { startMs: 0, endMs: 500 })).rejects.toThrow(/at least 1 second/);
    await expect(svc.requestTrim(scope, 'u', 'v1', { startMs: 0, endMs: 16 * 60_000 })).rejects.toThrow(/15 minutes/);
    await expect(svc.requestTrim(scope, 'u', 'v1', { startMs: 61_000, endMs: 70_000 })).rejects.toThrow(/past the end/);
  });

  it('limits an organization to five trims at a time', async () => {
    jest.spyOn(MediaAssetModel, 'findOne').mockResolvedValue(video as never);
    (VideoEditJobModel.countDocuments as jest.Mock).mockResolvedValue(5);
    await expect(new VideoEditService().requestTrim(scope, 'u', 'v1', { startMs: 0, endMs: 5000 })).rejects.toThrow(/Five videos/);
  });

  it('hands the worker signed URLs when it claims a job', async () => {
    jest.spyOn(VideoEditJobModel, 'findOneAndUpdate').mockResolvedValue({ _id: 'j1', organizationId: 'org', sourceAssetId: 'v1', resultStorageKey: 'out.mp4', startMs: 0, endMs: 5000 } as never);
    jest.spyOn(MediaAssetModel, 'findOne').mockReturnValue({ lean: async () => video } as never);
    jest.spyOn(storageService, 'getSignedReadUrl').mockResolvedValue('https://s3/get');
    jest.spyOn(storageService, 'generatePresignedUploadUrl').mockResolvedValue({ uploadUrl: 'https://s3/put', headers: { 'Content-Type': 'video/mp4' } } as never);
    const claim = await new VideoEditService().claim();
    expect(claim).toMatchObject({ jobId: 'j1', sourceUrl: 'https://s3/get', uploadUrl: 'https://s3/put', sourceBytes: 100_000_000 });
    const filter = (VideoEditJobModel.findOneAndUpdate as jest.Mock).mock.calls[0][0];
    expect(filter.attempts).toEqual({ $lt: 3 });
  });

  it('creates the trimmed asset on success, and retries a transient failure', async () => {
    const job: any = { _id: 'j1', organizationId: 'org', workspaceId: 'ws', sourceAssetId: 'v1', resultStorageKey: 'out.mp4', startMs: 1000, endMs: 6000, attempts: 1, createdBy: 'u1', save: jest.fn() };
    jest.spyOn(VideoEditJobModel, 'findOne').mockResolvedValue(job);
    jest.spyOn(MediaAssetModel, 'findById').mockReturnValue({ lean: async () => video } as never);
    const create = jest.spyOn(MediaAssetModel, 'create').mockResolvedValue({ _id: 'v2' } as never);
    const done = await new VideoEditService().complete('j1', { ok: true, sizeBytes: 2_000_000, durationMs: 5000, checksum: 'abc' });
    expect(done).toMatchObject({ status: 'done', resultAssetId: 'v2' });
    expect(create.mock.calls[0][0]).toMatchObject({ originalFilename: 'launch-trimmed.mp4', mimeType: 'video/mp4', durationSeconds: 5, metadata: { trimmedFrom: 'v1' } });

    const failing: any = { ...job, status: 'processing', save: jest.fn() };
    (VideoEditJobModel.findOne as jest.Mock).mockResolvedValue(failing);
    expect(await new VideoEditService().complete('j1', { ok: false, error: 'Upload timed out' })).toMatchObject({ status: 'queued' });
    const bad: any = { ...job, status: 'processing', save: jest.fn() };
    (VideoEditJobModel.findOne as jest.Mock).mockResolvedValue(bad);
    expect(await new VideoEditService().complete('j1', { ok: false, error: 'Invalid video: no video stream found.' })).toMatchObject({ status: 'failed' });
  });
});
