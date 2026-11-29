import { apiClient } from './client';

function q(params?: Record<string, string | number | boolean | undefined | null>) {
  return params ? { params } : undefined;
}

export async function fileToBase64(file: File): Promise<{ dataBase64: string; mimeType: string }> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return { dataBase64: btoa(binary), mimeType: file.type || 'application/octet-stream' };
}

const base = (accountId: string) => `/api/v1/youtube/${accountId}`;

export const youtubeApi = {
  capabilities: (accountId: string) => apiClient.get<any>(`${base(accountId)}/capabilities`),
  listVideos: (accountId: string, params?: { pageToken?: string; privacy?: string }) =>
    apiClient.get<any>(`${base(accountId)}/videos`, q(params)),
  getVideo: (accountId: string, videoId: string) => apiClient.get<any>(`${base(accountId)}/videos/${videoId}`),
  updateVideo: (accountId: string, videoId: string, body: Record<string, unknown>) =>
    apiClient.patch<any>(`${base(accountId)}/videos/${videoId}`, body),
  deleteVideo: (accountId: string, videoId: string) => apiClient.delete<any>(`${base(accountId)}/videos/${videoId}`),
  setThumbnail: (accountId: string, videoId: string, body: { dataBase64: string; mimeType?: string }) =>
    apiClient.post<any>(`${base(accountId)}/videos/${videoId}/thumbnail`, body),
  categories: (accountId: string) => apiClient.get<Array<{ id: string; title: string }>>(`${base(accountId)}/categories`),
  languages: (accountId: string) => apiClient.get<Array<{ id: string; name: string }>>(`${base(accountId)}/languages`),
  listPlaylists: (accountId: string) => apiClient.get<any>(`${base(accountId)}/playlists`),
  createPlaylist: (accountId: string, body: Record<string, unknown>) => apiClient.post<any>(`${base(accountId)}/playlists`, body),
  updatePlaylist: (accountId: string, playlistId: string, body: Record<string, unknown>) =>
    apiClient.patch<any>(`${base(accountId)}/playlists/${playlistId}`, body),
  deletePlaylist: (accountId: string, playlistId: string) => apiClient.delete<any>(`${base(accountId)}/playlists/${playlistId}`),
  listPlaylistItems: (accountId: string, playlistId: string) =>
    apiClient.get<any>(`${base(accountId)}/playlists/${playlistId}/items`),
  addPlaylistItem: (accountId: string, playlistId: string, body: { videoId: string; position?: number }) =>
    apiClient.post<any>(`${base(accountId)}/playlists/${playlistId}/items`, body),
  movePlaylistItem: (accountId: string, itemId: string, body: { playlistId: string; videoId: string; position: number }) =>
    apiClient.patch<any>(`${base(accountId)}/playlist-items/${itemId}`, body),
  deletePlaylistItem: (accountId: string, itemId: string) => apiClient.delete<any>(`${base(accountId)}/playlist-items/${itemId}`),
  listComments: (accountId: string, params?: { videoId?: string; moderationStatus?: string; pageToken?: string }) =>
    apiClient.get<any>(`${base(accountId)}/comments`, q(params)),
  moderateComment: (accountId: string, commentId: string, moderationStatus: string) =>
    apiClient.post<any>(`${base(accountId)}/comments/${commentId}/moderate`, { moderationStatus }),
  replyComment: (accountId: string, commentId: string, text: string) =>
    apiClient.post<any>(`${base(accountId)}/comments/${commentId}/reply`, { text }),
  updateComment: (accountId: string, commentId: string, text: string) =>
    apiClient.patch<any>(`${base(accountId)}/comments/${commentId}`, { text }),
  deleteComment: (accountId: string, commentId: string) => apiClient.delete<any>(`${base(accountId)}/comments/${commentId}`),
  analytics: (accountId: string, params: Record<string, string | undefined>) =>
    apiClient.get<any>(`${base(accountId)}/analytics`, q(params)),
  listCaptions: (accountId: string, videoId: string) => apiClient.get<any[]>(`${base(accountId)}/videos/${videoId}/captions`),
  insertCaption: (accountId: string, videoId: string, body: Record<string, unknown>) =>
    apiClient.post<any>(`${base(accountId)}/videos/${videoId}/captions`, body),
  updateCaption: (accountId: string, captionId: string, body: Record<string, unknown>) =>
    apiClient.patch<any>(`${base(accountId)}/captions/${captionId}`, body),
  downloadCaption: (accountId: string, captionId: string) =>
    apiClient.get<{ content: string; format: string }>(`${base(accountId)}/captions/${captionId}/download`),
  deleteCaption: (accountId: string, captionId: string) => apiClient.delete<any>(`${base(accountId)}/captions/${captionId}`),
  getChannel: (accountId: string) => apiClient.get<any>(`${base(accountId)}/channel`),
  updateChannel: (accountId: string, body: Record<string, unknown>) => apiClient.patch<any>(`${base(accountId)}/channel`, body),
  uploadBanner: (accountId: string, body: { dataBase64: string; mimeType?: string }) =>
    apiClient.post<any>(`${base(accountId)}/channel/banner`, body),
  setWatermark: (accountId: string, body: { dataBase64: string; mimeType?: string }) =>
    apiClient.post<any>(`${base(accountId)}/channel/watermark`, body),
  unsetWatermark: (accountId: string) => apiClient.delete<any>(`${base(accountId)}/channel/watermark`),
  listSections: (accountId: string) => apiClient.get<any[]>(`${base(accountId)}/sections`),
  insertSection: (accountId: string, body: Record<string, unknown>) => apiClient.post<any>(`${base(accountId)}/sections`, body),
  deleteSection: (accountId: string, sectionId: string) => apiClient.delete<any>(`${base(accountId)}/sections/${sectionId}`),
  listBroadcasts: (accountId: string) => apiClient.get<any[]>(`${base(accountId)}/broadcasts`),
  createBroadcast: (accountId: string, body: Record<string, unknown>) => apiClient.post<any>(`${base(accountId)}/broadcasts`, body),
  transitionBroadcast: (accountId: string, broadcastId: string, broadcastStatus: string) =>
    apiClient.post<any>(`${base(accountId)}/broadcasts/${broadcastId}/transition`, { broadcastStatus }),
  deleteBroadcast: (accountId: string, broadcastId: string) =>
    apiClient.delete<any>(`${base(accountId)}/broadcasts/${broadcastId}`),
  listChat: (accountId: string, liveChatId: string) =>
    apiClient.get<any>(`${base(accountId)}/live-chat/${liveChatId}/messages`),
  sendChat: (accountId: string, liveChatId: string, text: string) =>
    apiClient.post<any>(`${base(accountId)}/live-chat/${liveChatId}/messages`, { text }),
  deleteChatMessage: (accountId: string, messageId: string) =>
    apiClient.delete<any>(`${base(accountId)}/live-chat/messages/${messageId}`),
  listBans: (accountId: string, liveChatId: string) => apiClient.get<any[]>(`${base(accountId)}/live-chat/${liveChatId}/bans`),
  banUser: (accountId: string, liveChatId: string, channelId: string) =>
    apiClient.post<any>(`${base(accountId)}/live-chat/${liveChatId}/bans`, { channelId }),
  deleteBan: (accountId: string, banId: string) => apiClient.delete<any>(`${base(accountId)}/live-chat/bans/${banId}`),
  listModerators: (accountId: string, liveChatId: string) =>
    apiClient.get<any[]>(`${base(accountId)}/live-chat/${liveChatId}/moderators`),
  addModerator: (accountId: string, liveChatId: string, channelId: string) =>
    apiClient.post<any>(`${base(accountId)}/live-chat/${liveChatId}/moderators`, { channelId }),
  deleteModerator: (accountId: string, moderatorId: string) =>
    apiClient.delete<any>(`${base(accountId)}/live-chat/moderators/${moderatorId}`),
  listSuperChats: (accountId: string) => apiClient.get<any[]>(`${base(accountId)}/super-chats`),
  listSubscriptions: (accountId: string) => apiClient.get<any>(`${base(accountId)}/subscriptions`),
  subscribe: (accountId: string, channelId: string) => apiClient.post<any>(`${base(accountId)}/subscriptions`, { channelId }),
  unsubscribe: (accountId: string, subscriptionId: string) =>
    apiClient.delete<any>(`${base(accountId)}/subscriptions/${subscriptionId}`),
  listActivities: (accountId: string) => apiClient.get<any[]>(`${base(accountId)}/activities`),
  reporting: (accountId: string) => apiClient.get<any>(`${base(accountId)}/reporting`),
  createReportingJob: (accountId: string, reportTypeId: string, name?: string) =>
    apiClient.post<any>(`${base(accountId)}/reporting/jobs`, { reportTypeId, name }),
  syncReporting: (accountId: string) => apiClient.post<any>(`${base(accountId)}/reporting/sync`),
  memberships: (accountId: string) => apiClient.get<any>(`${base(accountId)}/memberships`),
};
