import { desk } from './desk';

type PickedAsset = {
  uri?: string;
  fileName?: string;
  type?: string;
  fileSize?: number;
};

async function pickLibraryAsset(): Promise<PickedAsset> {
  const picker = require('react-native-image-picker') as {
    launchImageLibrary: (
      options: { mediaType: string; selectionLimit: number },
      callback: (result: { didCancel?: boolean; errorMessage?: string; assets?: PickedAsset[] }) => void
    ) => void;
  };
  if (!picker?.launchImageLibrary) {
    throw new Error('The media picker is not installed on this build.');
  }
  return new Promise((resolve, reject) => {
    picker.launchImageLibrary({ mediaType: 'mixed', selectionLimit: 1 }, (result) => {
      if (result.didCancel) {
        reject(new Error('No file was picked.'));
        return;
      }
      if (result.errorMessage) {
        reject(new Error(result.errorMessage));
        return;
      }
      const asset = result.assets?.[0];
      if (!asset?.uri) {
        reject(new Error('The picker did not return a file.'));
        return;
      }
      resolve(asset);
    });
  });
}

export async function uploadLibraryAsset() {
  const asset = await pickLibraryAsset();
  const filename = asset.fileName || 'upload.jpg';
  const mimeType = asset.type || 'image/jpeg';
  const size = asset.fileSize || 1024;
  const session = await desk.post<{
    sessionId: string;
    uploadUrl: string;
    uploadHeaders?: Record<string, string>;
  }>('/api/v1/media/upload-session', {
    originalFilename: filename,
    mimeType,
    expectedSizeBytes: size,
  });
  if (!session?.sessionId || !session.uploadUrl) {
    throw new Error('The desk did not return an upload session.');
  }
  const file = await fetch(asset.uri as string);
  const body = await file.blob();
  const headers = session.uploadHeaders && Object.keys(session.uploadHeaders).length
    ? session.uploadHeaders
    : { 'Content-Type': mimeType };
  const put = await fetch(session.uploadUrl, { method: 'PUT', headers, body });
  if (!put.ok) {
    throw new Error(`Storage upload failed with status ${put.status}`);
  }
  return desk.post('/api/v1/media/confirm-upload', {
    sessionId: session.sessionId,
    originalFilename: filename,
    mimeType,
    actualSizeBytes: asset.fileSize || body.size,
  });
}
