import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { mediaApi, putFileToPresignedUrl } from '../../api/media';
import { useTenantStore } from '../../tenant/tenant-store';
import { queryKeys } from '../query-keys';

export function useMediaList(filters?: { mediaType?: string; status?: string }) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.media.list(orgId, wsId, filters),
    queryFn: () => mediaApi.list(filters),
    enabled: Boolean(orgId && wsId),
  });
}

export function useMediaAsset(assetId: string) {
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useQuery({
    queryKey: queryKeys.media.detail(orgId, wsId, assetId),
    queryFn: () => mediaApi.getById(assetId),
    enabled: Boolean(orgId && wsId && assetId),
  });
}

export function useUploadMedia() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: async ({
      file,
      onProgress,
    }: {
      file: File;
      onProgress?: (percentage: number) => void;
    }) => {
      // Step 1: Request presigned S3 upload session
      const session = await mediaApi.createUploadSession({
        filename: file.name,
        originalFilename: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
        expectedSizeBytes: file.size,
      });

      const resolvedSessionId = session.sessionId || (session as any)._id || (session as any).id;
      const resolvedUploadUrl = session.uploadUrl || (session as any).presignedUploadUrl;
      const uploadHeaders: Record<string, string> =
        session.uploadHeaders && Object.keys(session.uploadHeaders).length > 0
          ? session.uploadHeaders
          : { 'Content-Type': file.type || 'application/octet-stream' };

      // Step 2: Upload file directly to S3 / MinIO using only signed headers
      if (resolvedUploadUrl) {
        await putFileToPresignedUrl(resolvedUploadUrl, file, uploadHeaders, onProgress);
      }

      // Step 3: Confirm upload session and register asset record
      const asset = await mediaApi.confirmUpload({
        sessionId: resolvedSessionId,
        originalFilename: file.name,
        mimeType: file.type || 'application/octet-stream',
        sizeBytes: file.size,
      });

      return asset;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'media'] });
    },
  });
}

export function useDeleteMedia() {
  const queryClient = useQueryClient();
  const { activeOrganization, activeWorkspace } = useTenantStore();
  const orgId = activeOrganization?._id || '';
  const wsId = activeWorkspace?._id || '';

  return useMutation({
    mutationFn: (mediaAssetId: string) => mediaApi.delete(mediaAssetId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['organizations', orgId, 'workspaces', wsId, 'media'] });
    },
  });
}
