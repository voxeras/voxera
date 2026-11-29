const DATA = 'https://www.googleapis.com/youtube/v3';
const UPLOAD = 'https://www.googleapis.com/upload/youtube/v3';
const ANALYTICS = 'https://youtubeanalytics.googleapis.com/v2/reports';
const REPORTING = 'https://youtubereporting.googleapis.com/v1';

export class YouTubeRequestError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = 'YouTubeRequestError';
  }
}

export function parseIsoDurationSeconds(iso?: string | null): number {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  return Number(match[1] || 0) * 3600 + Number(match[2] || 0) * 60 + Number(match[3] || 0);
}

export function mapYouTubeVideo(item: any) {
  const title = item.snippet?.title || '';
  const description = item.snippet?.description || '';
  const durationSeconds = parseIsoDurationSeconds(item.contentDetails?.duration);
  const privacyStatus = item.status?.privacyStatus || 'private';
  const publishAt = item.status?.publishAt || null;
  const scheduled =
    privacyStatus === 'private' && Boolean(publishAt) && new Date(publishAt).getTime() > Date.now();
  const isShort =
    (durationSeconds > 0 && durationSeconds <= 60) || /#shorts\b/i.test(`${title}\n${description}`);

  return {
    id: item.id as string,
    title,
    description,
    tags: (item.snippet?.tags || []) as string[],
    categoryId: (item.snippet?.categoryId || '') as string,
    defaultLanguage: (item.snippet?.defaultLanguage || '') as string,
    defaultAudioLanguage: (item.snippet?.defaultAudioLanguage || '') as string,
    thumbnails: item.snippet?.thumbnails || {},
    publishedAt: item.snippet?.publishedAt || null,
    privacyStatus,
    publishAt,
    scheduled,
    embeddable: Boolean(item.status?.embeddable),
    license: (item.status?.license || 'youtube') as string,
    madeForKids: Boolean(item.status?.selfDeclaredMadeForKids || item.status?.madeForKids),
    publicStatsViewable: item.status?.publicStatsViewable !== false,
    durationSeconds,
    isShort,
    definition: item.contentDetails?.definition || null,
    caption: item.contentDetails?.caption === 'true',
    statistics: {
      viewCount: Number(item.statistics?.viewCount || 0),
      likeCount: Number(item.statistics?.likeCount || 0),
      commentCount: Number(item.statistics?.commentCount || 0),
    },
    processingStatus: item.processingDetails?.processingStatus || null,
    processingFailureReason: item.processingDetails?.processingFailureReason || null,
    uploadStatus: item.status?.uploadStatus || null,
    suggestions: item.suggestions || null,
    localizations: item.localizations || {},
    recordingDate: item.recordingDetails?.recordingDate || null,
  };
}

export type YouTubeVideo = ReturnType<typeof mapYouTubeVideo>;

export interface VideoUpdateInput {
  title?: string;
  description?: string;
  tags?: string[];
  categoryId?: string;
  defaultLanguage?: string;
  defaultAudioLanguage?: string;
  privacyStatus?: 'public' | 'unlisted' | 'private';
  embeddable?: boolean;
  license?: 'youtube' | 'creativeCommon';
  madeForKids?: boolean;
  publishAt?: string | null;
  publicStatsViewable?: boolean;
  localizations?: Record<string, { title?: string; description?: string }>;
  recordingDate?: string | null;
}

function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  return search.toString();
}

function matchesPrivacy(video: YouTubeVideo, privacy?: string): boolean {
  if (!privacy || privacy === 'all') return true;
  if (privacy === 'scheduled') return video.scheduled;
  if (privacy === 'private') return video.privacyStatus === 'private' && !video.scheduled;
  return video.privacyStatus === privacy;
}

export class YouTubeClient {
  constructor(private readonly accessToken: string) {}

  private async request(url: string, init?: RequestInit): Promise<any> {
    const headers = new Headers(init?.headers);
    headers.set('Authorization', `Bearer ${this.accessToken}`);
    const res = await fetch(url, { ...init, headers });
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json')) {
      const text = await res.text();
      if (!res.ok) throw new YouTubeRequestError(text || res.statusText, res.status);
      return { raw: text };
    }
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new YouTubeRequestError(data.error?.message || data.error?.errors?.[0]?.message || res.statusText, res.status, data);
    }
    return data;
  }

  async getMineChannel(): Promise<any> {
    const data = await this.request(
      `${DATA}/channels?${qs({ part: 'snippet,contentDetails,statistics,brandingSettings,status', mine: true })}`
    );
    return data.items?.[0] || null;
  }

  async listLanguages(): Promise<Array<{ id: string; name: string }>> {
    const data = await this.request(`${DATA}/i18nLanguages?${qs({ part: 'snippet' })}`);
    return (data.items || []).map((item: any) => ({
      id: item.id || item.snippet?.hl,
      name: item.snippet?.name || item.id,
    }));
  }

  async listCategories(regionCode = 'US'): Promise<Array<{ id: string; title: string }>> {
    const data = await this.request(
      `${DATA}/videoCategories?${qs({ part: 'snippet', regionCode })}`
    );
    return (data.items || [])
      .filter((item: any) => item.snippet?.assignable !== false)
      .map((item: any) => ({ id: item.id, title: item.snippet?.title || item.id }));
  }

  async listVideos(params: { pageToken?: string; privacy?: string; maxResults?: number } = {}): Promise<{
    videos: YouTubeVideo[];
    nextPageToken: string | null;
    uploadsPlaylistId: string | null;
  }> {
    const channel = await this.getMineChannel();
    const uploadsPlaylistId = channel?.contentDetails?.relatedPlaylists?.uploads || null;
    if (!uploadsPlaylistId) return { videos: [], nextPageToken: null, uploadsPlaylistId: null };

    const filtered = Boolean(params.privacy && params.privacy !== 'all');
    let pageToken = params.pageToken;
    const collected: YouTubeVideo[] = [];
    let nextPageToken: string | null = null;

    for (let page = 0; page < (filtered ? 4 : 1); page += 1) {
      const playlist = await this.request(
        `${DATA}/playlistItems?${qs({
          part: 'snippet,contentDetails',
          playlistId: uploadsPlaylistId,
          maxResults: params.maxResults || 25,
          pageToken,
        })}`
      );
      nextPageToken = playlist.nextPageToken || null;
      const ids = (playlist.items || [])
        .map((item: any) => item.contentDetails?.videoId || item.snippet?.resourceId?.videoId)
        .filter(Boolean);
      if (ids.length) {
        const videos = await this.getVideos(ids);
        collected.push(...videos.filter((video) => matchesPrivacy(video, params.privacy)));
      }
      if (!filtered || collected.length >= 12 || !nextPageToken) break;
      pageToken = nextPageToken;
    }

    return { videos: collected, nextPageToken, uploadsPlaylistId };
  }

  async getVideos(ids: string[]): Promise<YouTubeVideo[]> {
    if (!ids.length) return [];
    const data = await this.request(
      `${DATA}/videos?${qs({
        part: 'snippet,status,statistics,contentDetails,processingDetails,suggestions,localizations,recordingDetails',
        id: ids.join(','),
        maxResults: 50,
      })}`
    );
    const byId = new Map((data.items || []).map((item: any) => [item.id, mapYouTubeVideo(item)]));
    return ids.map((id) => byId.get(id)).filter(Boolean) as YouTubeVideo[];
  }

  async getVideo(videoId: string): Promise<YouTubeVideo> {
    const videos = await this.getVideos([videoId]);
    if (!videos[0]) throw new YouTubeRequestError('Video not found', 404);
    return videos[0];
  }

  private async getVideoRaw(videoId: string): Promise<any> {
    const data = await this.request(
      `${DATA}/videos?${qs({
        part: 'snippet,status,localizations,recordingDetails',
        id: videoId,
      })}`
    );
    if (!data.items?.[0]) throw new YouTubeRequestError('Video not found', 404);
    return data.items[0];
  }

  async updateVideo(videoId: string, patch: VideoUpdateInput): Promise<YouTubeVideo> {
    const current = await this.getVideoRaw(videoId);
    const snippet = {
      title: patch.title ?? current.snippet?.title,
      description: patch.description ?? current.snippet?.description ?? '',
      tags: patch.tags ?? current.snippet?.tags ?? [],
      categoryId: patch.categoryId ?? current.snippet?.categoryId,
      defaultLanguage: patch.defaultLanguage ?? current.snippet?.defaultLanguage,
      defaultAudioLanguage: patch.defaultAudioLanguage ?? current.snippet?.defaultAudioLanguage,
    };
    const status: Record<string, unknown> = {
      privacyStatus: patch.privacyStatus ?? current.status?.privacyStatus,
      embeddable: patch.embeddable ?? current.status?.embeddable,
      license: patch.license ?? current.status?.license,
      selfDeclaredMadeForKids: patch.madeForKids ?? current.status?.selfDeclaredMadeForKids,
      publicStatsViewable: patch.publicStatsViewable ?? current.status?.publicStatsViewable,
    };
    const publishAt = patch.publishAt === undefined ? current.status?.publishAt : patch.publishAt;
    if (publishAt) status.publishAt = publishAt;

    const body: Record<string, unknown> = {
      id: videoId,
      snippet,
      status,
    };
    const parts = ['snippet', 'status'];
    if (patch.localizations) {
      body.localizations = patch.localizations;
      parts.push('localizations');
    }
    if (patch.recordingDate !== undefined) {
      body.recordingDetails = patch.recordingDate ? { recordingDate: patch.recordingDate } : {};
      parts.push('recordingDetails');
    }

    await this.request(`${DATA}/videos?${qs({ part: parts.join(',') })}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    return this.getVideo(videoId);
  }

  async deleteVideo(videoId: string): Promise<void> {
    await this.request(`${DATA}/videos?${qs({ id: videoId })}`, { method: 'DELETE' });
  }

  async setThumbnail(videoId: string, bytes: Buffer, mimeType: string): Promise<any> {
    return this.request(
      `${UPLOAD}/thumbnails/set?${qs({ videoId, uploadType: 'media' })}`,
      {
        method: 'POST',
        headers: { 'Content-Type': mimeType || 'image/jpeg' },
        body: bytes,
      }
    );
  }

  async listPlaylists(pageToken?: string): Promise<any> {
    const data = await this.request(
      `${DATA}/playlists?${qs({ part: 'snippet,status,contentDetails', mine: true, maxResults: 50, pageToken })}`
    );
    return {
      playlists: (data.items || []).map(mapPlaylist),
      nextPageToken: data.nextPageToken || null,
    };
  }

  async createPlaylist(input: { title: string; description?: string; privacyStatus?: string }): Promise<any> {
    const data = await this.request(`${DATA}/playlists?part=snippet,status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: { title: input.title, description: input.description || '' },
        status: { privacyStatus: input.privacyStatus || 'private' },
      }),
    });
    return mapPlaylist(data);
  }

  async updatePlaylist(
    playlistId: string,
    input: { title?: string; description?: string; privacyStatus?: string }
  ): Promise<any> {
    const current = await this.request(`${DATA}/playlists?${qs({ part: 'snippet,status', id: playlistId })}`);
    const item = current.items?.[0];
    if (!item) throw new YouTubeRequestError('Playlist not found', 404);
    const data = await this.request(`${DATA}/playlists?part=snippet,status`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: playlistId,
        snippet: {
          title: input.title ?? item.snippet?.title,
          description: input.description ?? item.snippet?.description ?? '',
        },
        status: { privacyStatus: input.privacyStatus ?? item.status?.privacyStatus },
      }),
    });
    return mapPlaylist(data);
  }

  async deletePlaylist(playlistId: string): Promise<void> {
    await this.request(`${DATA}/playlists?${qs({ id: playlistId })}`, { method: 'DELETE' });
  }

  async listPlaylistItems(playlistId: string, pageToken?: string): Promise<any> {
    const data = await this.request(
      `${DATA}/playlistItems?${qs({
        part: 'snippet,contentDetails,status',
        playlistId,
        maxResults: 50,
        pageToken,
      })}`
    );
    return {
      items: (data.items || []).map(mapPlaylistItem),
      nextPageToken: data.nextPageToken || null,
    };
  }

  async insertPlaylistItem(playlistId: string, videoId: string, position?: number): Promise<any> {
    const snippet: Record<string, unknown> = {
      playlistId,
      resourceId: { kind: 'youtube#video', videoId },
    };
    if (position !== undefined) snippet.position = position;
    const data = await this.request(`${DATA}/playlistItems?part=snippet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snippet }),
    });
    return mapPlaylistItem(data);
  }

  async movePlaylistItem(itemId: string, playlistId: string, videoId: string, position: number): Promise<any> {
    const data = await this.request(`${DATA}/playlistItems?part=snippet`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: itemId,
        snippet: {
          playlistId,
          position,
          resourceId: { kind: 'youtube#video', videoId },
        },
      }),
    });
    return mapPlaylistItem(data);
  }

  async deletePlaylistItem(itemId: string): Promise<void> {
    await this.request(`${DATA}/playlistItems?${qs({ id: itemId })}`, { method: 'DELETE' });
  }

  async listCommentThreads(params: {
    channelId?: string;
    videoId?: string;
    moderationStatus?: string;
    pageToken?: string;
  }): Promise<any> {
    const data = await this.request(
      `${DATA}/commentThreads?${qs({
        part: 'snippet,replies',
        allThreadsRelatedToChannelId: params.videoId ? undefined : params.channelId,
        videoId: params.videoId,
        moderationStatus: params.moderationStatus || undefined,
        order: params.moderationStatus ? undefined : 'time',
        maxResults: 50,
        pageToken: params.pageToken,
        textFormat: 'plainText',
      })}`
    );
    return {
      comments: (data.items || []).map(mapCommentThread),
      nextPageToken: data.nextPageToken || null,
    };
  }

  async moderateComment(commentId: string, moderationStatus: string): Promise<void> {
    await this.request(
      `${DATA}/comments/setModerationStatus?${qs({ id: commentId, moderationStatus })}`,
      { method: 'POST' }
    );
  }

  async updateComment(commentId: string, text: string): Promise<any> {
    return this.request(`${DATA}/comments?part=snippet`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: commentId, snippet: { textOriginal: text } }),
    });
  }

  async deleteComment(commentId: string): Promise<void> {
    await this.request(`${DATA}/comments?${qs({ id: commentId })}`, { method: 'DELETE' });
  }

  async replyToComment(parentId: string, text: string): Promise<any> {
    return this.request(`${DATA}/comments?part=snippet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ snippet: { parentId, textOriginal: text } }),
    });
  }

  async queryAnalytics(params: {
    channelId: string;
    startDate: string;
    endDate: string;
    metrics: string;
    dimensions?: string;
    filters?: string;
    sort?: string;
    maxResults?: number;
  }): Promise<{ headers: string[]; rows: Array<Record<string, string | number>> }> {
    const data = await this.request(
      `${ANALYTICS}?${qs({
        ids: `channel==${params.channelId}`,
        startDate: params.startDate,
        endDate: params.endDate,
        metrics: params.metrics,
        dimensions: params.dimensions,
        filters: params.filters,
        sort: params.sort,
        maxResults: params.maxResults,
      })}`
    );
    const headers: string[] = (data.columnHeaders || []).map((header: any) => header.name);
    const rows = (data.rows || []).map((row: any[]) => {
      const record: Record<string, string | number> = {};
      headers.forEach((name, index) => {
        record[name] = row[index];
      });
      return record;
    });
    return { headers, rows };
  }

  async listCaptions(videoId: string): Promise<any[]> {
    const data = await this.request(`${DATA}/captions?${qs({ part: 'snippet', videoId })}`);
    return (data.items || []).map((item: any) => ({
      id: item.id,
      videoId: item.snippet?.videoId,
      language: item.snippet?.language,
      name: item.snippet?.name,
      trackKind: item.snippet?.trackKind,
      isDraft: Boolean(item.snippet?.isDraft),
      lastUpdated: item.snippet?.lastUpdated,
    }));
  }

  async insertCaption(input: {
    videoId: string;
    language: string;
    name: string;
    bytes: Buffer;
    mimeType?: string;
  }): Promise<any> {
    const boundary = `voxera_${Date.now()}`;
    const metadata = JSON.stringify({
      snippet: { videoId: input.videoId, language: input.language, name: input.name },
    });
    const preamble = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${input.mimeType || 'text/plain'}\r\n\r\n`
    );
    const closing = Buffer.from(`\r\n--${boundary}--`);
    const body = Buffer.concat([preamble, input.bytes, closing]);
    return this.request(`${UPLOAD}/captions?part=snippet&uploadType=multipart`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
  }

  async updateCaption(captionId: string, bytes: Buffer, mimeType?: string): Promise<any> {
    const boundary = `voxera_${Date.now()}`;
    const metadata = JSON.stringify({ id: captionId, snippet: { isDraft: false } });
    const preamble = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${mimeType || 'text/plain'}\r\n\r\n`
    );
    const body = Buffer.concat([preamble, bytes, Buffer.from(`\r\n--${boundary}--`)]);
    return this.request(`${UPLOAD}/captions?part=snippet&uploadType=multipart`, {
      method: 'PUT',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
  }

  async downloadCaption(captionId: string, format = 'srt'): Promise<string> {
    const data = await this.request(`${DATA}/captions/${encodeURIComponent(captionId)}?${qs({ tfmt: format })}`);
    return typeof data.raw === 'string' ? data.raw : JSON.stringify(data);
  }

  async deleteCaption(captionId: string): Promise<void> {
    await this.request(`${DATA}/captions?${qs({ id: captionId })}`, { method: 'DELETE' });
  }

  async updateBranding(channelId: string, branding: Record<string, unknown>): Promise<any> {
    const current = await this.getMineChannel();
    const channel = {
      ...(current?.brandingSettings?.channel || {}),
      ...branding,
    };
    return this.request(`${DATA}/channels?part=brandingSettings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: channelId,
        brandingSettings: { channel },
      }),
    });
  }

  async uploadBanner(bytes: Buffer, mimeType: string): Promise<string> {
    const data = await this.request(`${UPLOAD}/channelBanners/insert?uploadType=media`, {
      method: 'POST',
      headers: { 'Content-Type': mimeType || 'image/jpeg' },
      body: bytes,
    });
    return data.url as string;
  }

  async setBanner(channelId: string, bannerUrl: string): Promise<any> {
    const current = await this.getMineChannel();
    return this.request(`${DATA}/channels?part=brandingSettings`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: channelId,
        brandingSettings: {
          channel: current?.brandingSettings?.channel || {},
          image: { ...(current?.brandingSettings?.image || {}), bannerExternalUrl: bannerUrl },
        },
      }),
    });
  }

  async setWatermark(channelId: string, bytes: Buffer, mimeType: string): Promise<void> {
    const boundary = `voxera_${Date.now()}`;
    const metadata = JSON.stringify({
      timing: { type: 'offsetFromEnd', offsetMs: 10000, durationMs: 15000 },
      position: { type: 'corner', cornerPosition: 'topRight' },
    });
    const preamble = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n--${boundary}\r\nContent-Type: ${mimeType || 'image/png'}\r\n\r\n`
    );
    const body = Buffer.concat([preamble, bytes, Buffer.from(`\r\n--${boundary}--`)]);
    await this.request(`${UPLOAD}/watermarks/set?${qs({ channelId, uploadType: 'multipart' })}`, {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    });
  }

  async unsetWatermark(channelId: string): Promise<void> {
    await this.request(`${DATA}/watermarks/unset?${qs({ channelId })}`, { method: 'POST' });
  }

  async listSections(): Promise<any[]> {
    const data = await this.request(
      `${DATA}/channelSections?${qs({ part: 'snippet,contentDetails', mine: true })}`
    );
    return (data.items || []).map(mapSection);
  }

  async insertSection(input: {
    type: string;
    title?: string;
    position?: number;
    playlistIds?: string[];
  }): Promise<any> {
    const data = await this.request(`${DATA}/channelSections?part=snippet,contentDetails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: { type: input.type, title: input.title, position: input.position },
        contentDetails: input.playlistIds?.length ? { playlists: input.playlistIds } : undefined,
      }),
    });
    return mapSection(data);
  }

  async updateSection(
    sectionId: string,
    input: { title?: string; position?: number; playlistIds?: string[]; type?: string }
  ): Promise<any> {
    const data = await this.request(`${DATA}/channelSections?part=snippet,contentDetails`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        id: sectionId,
        snippet: { type: input.type, title: input.title, position: input.position },
        contentDetails: input.playlistIds?.length ? { playlists: input.playlistIds } : undefined,
      }),
    });
    return mapSection(data);
  }

  async deleteSection(sectionId: string): Promise<void> {
    await this.request(`${DATA}/channelSections?${qs({ id: sectionId })}`, { method: 'DELETE' });
  }

  async listBroadcasts(): Promise<any[]> {
    const data = await this.request(
      `${DATA}/liveBroadcasts?${qs({
        part: 'snippet,status,contentDetails',
        mine: true,
        maxResults: 50,
      })}`
    );
    return data.items || [];
  }

  async insertBroadcast(input: {
    title: string;
    description?: string;
    scheduledStartTime: string;
    privacyStatus?: string;
  }): Promise<any> {
    return this.request(`${DATA}/liveBroadcasts?part=snippet,status,contentDetails`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: {
          title: input.title,
          description: input.description || '',
          scheduledStartTime: input.scheduledStartTime,
        },
        status: { privacyStatus: input.privacyStatus || 'public' },
        contentDetails: { enableAutoStart: true, enableAutoStop: true, enableDvr: true },
      }),
    });
  }

  async insertStream(title: string): Promise<any> {
    return this.request(`${DATA}/liveStreams?part=snippet,cdn,status`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: { title },
        cdn: { frameRate: 'variable', ingestionType: 'rtmp', resolution: 'variable' },
      }),
    });
  }

  async bindBroadcast(broadcastId: string, streamId: string): Promise<any> {
    return this.request(
      `${DATA}/liveBroadcasts/bind?${qs({ part: 'id,contentDetails,snippet', id: broadcastId, streamId })}`,
      { method: 'POST' }
    );
  }

  async transitionBroadcast(broadcastId: string, broadcastStatus: string): Promise<any> {
    return this.request(
      `${DATA}/liveBroadcasts/transition?${qs({
        part: 'id,status,snippet',
        id: broadcastId,
        broadcastStatus,
      })}`,
      { method: 'POST' }
    );
  }

  async deleteBroadcast(broadcastId: string): Promise<void> {
    await this.request(`${DATA}/liveBroadcasts?${qs({ id: broadcastId })}`, { method: 'DELETE' });
  }

  async listChatMessages(liveChatId: string, pageToken?: string): Promise<any> {
    return this.request(
      `${DATA}/liveChat/messages?${qs({
        part: 'snippet,authorDetails',
        liveChatId,
        pageToken,
      })}`
    );
  }

  async insertChatMessage(liveChatId: string, messageText: string): Promise<any> {
    return this.request(`${DATA}/liveChat/messages?part=snippet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: {
          liveChatId,
          type: 'textMessageEvent',
          textMessageDetails: { messageText },
        },
      }),
    });
  }

  async deleteChatMessage(messageId: string): Promise<void> {
    await this.request(`${DATA}/liveChat/messages?${qs({ id: messageId })}`, { method: 'DELETE' });
  }

  async listBans(liveChatId: string): Promise<any[]> {
    const data = await this.request(
      `${DATA}/liveChat/bans?${qs({ part: 'snippet', liveChatId })}`
    );
    return data.items || [];
  }

  async insertBan(liveChatId: string, channelId: string, type: 'permanent' | 'temporary' = 'permanent'): Promise<any> {
    return this.request(`${DATA}/liveChat/bans?part=snippet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: {
          liveChatId,
          type,
          bannedUserDetails: { channelId },
        },
      }),
    });
  }

  async deleteBan(banId: string): Promise<void> {
    await this.request(`${DATA}/liveChat/bans?${qs({ id: banId })}`, { method: 'DELETE' });
  }

  async listModerators(liveChatId: string): Promise<any[]> {
    const data = await this.request(
      `${DATA}/liveChat/moderators?${qs({ part: 'snippet', liveChatId })}`
    );
    return data.items || [];
  }

  async insertModerator(liveChatId: string, channelId: string): Promise<any> {
    return this.request(`${DATA}/liveChat/moderators?part=snippet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: { liveChatId, moderatorDetails: { channelId } },
      }),
    });
  }

  async deleteModerator(moderatorId: string): Promise<void> {
    await this.request(`${DATA}/liveChat/moderators?${qs({ id: moderatorId })}`, { method: 'DELETE' });
  }

  async listSuperChats(): Promise<any[]> {
    const data = await this.request(`${DATA}/superChatEvents?${qs({ part: 'snippet', maxResults: 50 })}`);
    return data.items || [];
  }

  async listSubscriptions(pageToken?: string): Promise<any> {
    const data = await this.request(
      `${DATA}/subscriptions?${qs({ part: 'snippet', mine: true, maxResults: 50, pageToken })}`
    );
    return {
      subscriptions: (data.items || []).map((item: any) => ({
        id: item.id,
        title: item.snippet?.title,
        description: item.snippet?.description,
        channelId: item.snippet?.resourceId?.channelId,
        thumbnails: item.snippet?.thumbnails,
      })),
      nextPageToken: data.nextPageToken || null,
    };
  }

  async insertSubscription(channelId: string): Promise<any> {
    return this.request(`${DATA}/subscriptions?part=snippet`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        snippet: { resourceId: { kind: 'youtube#channel', channelId } },
      }),
    });
  }

  async deleteSubscription(subscriptionId: string): Promise<void> {
    await this.request(`${DATA}/subscriptions?${qs({ id: subscriptionId })}`, { method: 'DELETE' });
  }

  async listActivities(): Promise<any[]> {
    const data = await this.request(
      `${DATA}/activities?${qs({ part: 'snippet,contentDetails', mine: true, maxResults: 25 })}`
    );
    return (data.items || []).map((item: any) => ({
      id: item.id,
      title: item.snippet?.title,
      description: item.snippet?.description,
      type: item.snippet?.type,
      publishedAt: item.snippet?.publishedAt,
      contentDetails: item.contentDetails,
    }));
  }

  async listReportTypes(): Promise<any[]> {
    const data = await this.request(`${REPORTING}/reportTypes`);
    return data.reportTypes || [];
  }

  async listReportingJobs(): Promise<any[]> {
    const data = await this.request(`${REPORTING}/jobs`);
    return data.jobs || [];
  }

  async createReportingJob(reportTypeId: string, name: string): Promise<any> {
    return this.request(`${REPORTING}/jobs`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reportTypeId, name }),
    });
  }

  async deleteReportingJob(jobId: string): Promise<void> {
    await this.request(`${REPORTING}/jobs/${encodeURIComponent(jobId)}`, { method: 'DELETE' });
  }

  async listJobReports(jobId: string): Promise<any[]> {
    const data = await this.request(`${REPORTING}/jobs/${encodeURIComponent(jobId)}/reports`);
    return data.reports || [];
  }

  async downloadReport(downloadUrl: string): Promise<string> {
    const res = await fetch(downloadUrl, {
      headers: { Authorization: `Bearer ${this.accessToken}` },
      redirect: 'manual',
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new YouTubeRequestError('Report download redirect missing', res.status);
      const file = await fetch(location);
      if (!file.ok) throw new YouTubeRequestError(await file.text(), file.status);
      return file.text();
    }
    if (!res.ok) throw new YouTubeRequestError(await res.text(), res.status);
    return res.text();
  }

  async listMembershipLevels(): Promise<any[]> {
    const data = await this.request(`${DATA}/membershipsLevels?${qs({ part: 'snippet' })}`);
    return data.items || [];
  }

  async listMembers(): Promise<any[]> {
    const data = await this.request(`${DATA}/members?${qs({ part: 'snippet', maxResults: 50 })}`);
    return data.items || [];
  }
}

function mapPlaylist(item: any) {
  return {
    id: item.id,
    title: item.snippet?.title || '',
    description: item.snippet?.description || '',
    privacyStatus: item.status?.privacyStatus || 'private',
    itemCount: item.contentDetails?.itemCount ?? 0,
    thumbnails: item.snippet?.thumbnails || {},
    publishedAt: item.snippet?.publishedAt || null,
  };
}

function mapPlaylistItem(item: any) {
  return {
    id: item.id,
    playlistId: item.snippet?.playlistId,
    videoId: item.snippet?.resourceId?.videoId || item.contentDetails?.videoId,
    title: item.snippet?.title || '',
    description: item.snippet?.description || '',
    position: item.snippet?.position ?? 0,
    thumbnails: item.snippet?.thumbnails || {},
    privacyStatus: item.status?.privacyStatus || null,
  };
}

function mapCommentThread(item: any) {
  const top = item.snippet?.topLevelComment;
  const snippet = top?.snippet || {};
  return {
    id: top?.id || item.id,
    threadId: item.id,
    videoId: item.snippet?.videoId || null,
    text: snippet.textOriginal || snippet.textDisplay || '',
    author: snippet.authorDisplayName || 'YouTube viewer',
    authorChannelId: snippet.authorChannelId?.value || null,
    likeCount: snippet.likeCount || 0,
    publishedAt: snippet.publishedAt || null,
    moderationStatus: snippet.moderationStatus || item.snippet?.moderationStatus || 'published',
    canReply: item.snippet?.canReply !== false,
    totalReplyCount: item.snippet?.totalReplyCount || 0,
    replies: (item.replies?.comments || []).map((reply: any) => ({
      id: reply.id,
      text: reply.snippet?.textOriginal || reply.snippet?.textDisplay || '',
      author: reply.snippet?.authorDisplayName || '',
      publishedAt: reply.snippet?.publishedAt || null,
    })),
  };
}

function mapSection(item: any) {
  return {
    id: item.id,
    type: item.snippet?.type,
    title: item.snippet?.title || '',
    position: item.snippet?.position ?? 0,
    playlistIds: item.contentDetails?.playlists || [],
  };
}
