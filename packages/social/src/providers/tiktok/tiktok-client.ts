import { ProviderRequestError, providerRequest } from '../../core/provider-http';

const API = 'https://open.tiktokapis.com/v2';

export class TikTokStudioClient {
  constructor(private readonly accessToken: string) {}

  async listVideos(cursor?: string) {
    const data = await providerRequest(
      `${API}/video/list/?fields=id,title,video_description,cover_image_url,share_url,create_time,view_count,like_count,comment_count,share_count`,
      this.accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ max_count: 20, cursor: cursor ? Number(cursor) : undefined }),
      }
    );
    if (data.error?.code && data.error.code !== 'ok') {
      throw new ProviderRequestError(data.error.message || 'TikTok video list failed', 400, data);
    }
    const videos = data.data?.videos || [];
    return {
      items: videos.map((item: any) => ({
        id: item.id,
        text: item.title || item.video_description || '',
        createdAt: item.create_time ? new Date(item.create_time * 1000).toISOString() : null,
        permalink: item.share_url,
        thumbnailUrl: item.cover_image_url,
        metrics: {
          views: item.view_count || 0,
          likes: item.like_count || 0,
          comments: item.comment_count || 0,
          shares: item.share_count || 0,
        },
      })),
      nextPageToken: data.data?.has_more ? String(data.data.cursor) : null,
    };
  }

  async videoById(videoId: string) {
    const data = await providerRequest(
      `${API}/video/query/?fields=id,view_count,like_count,comment_count,share_count`,
      this.accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ filters: { video_ids: [videoId] } }),
      }
    );
    if (data.error?.code && data.error.code !== 'ok') {
      throw new ProviderRequestError(data.error.message || 'TikTok video lookup failed', 400, data);
    }
    const video = (data.data?.videos || [])[0];
    if (!video) throw new ProviderRequestError('TikTok did not return this video', 404, data);
    return video;
  }

  async listComments(videoId: string, cursor?: string) {
    const data = await providerRequest(
      `${API}/comment/list/?fields=id,text,create_time,like_count,reply_count`,
      this.accessToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ video_id: videoId, max_count: 20, cursor: cursor ? Number(cursor) : 0 }),
      }
    );
    if (data.error?.code && data.error.code !== 'ok') {
      throw new ProviderRequestError(data.error.message || 'TikTok comment list failed', 400, data);
    }
    return (data.data?.comments || []).map((item: any) => ({
      id: item.id,
      text: item.text || '',
      author: 'TikTok user',
      createdAt: item.create_time ? new Date(item.create_time * 1000).toISOString() : null,
      likeCount: item.like_count || 0,
      videoId,
    }));
  }

  async replyToComment(videoId: string, commentId: string, text: string) {
    const data = await providerRequest(`${API}/comment/reply/`, this.accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ video_id: videoId, comment_id: commentId, text }),
    });
    if (data.error?.code && data.error.code !== 'ok') {
      throw new ProviderRequestError(data.error.message || 'TikTok comment reply failed', 400, data);
    }
    const replyId = data.data?.comment_id || data.data?.id;
    if (!replyId) {
      throw new ProviderRequestError('TikTok did not return a reply id', 502, data);
    }
    return { id: String(replyId) };
  }
}
