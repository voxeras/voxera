import { providerRequest } from '../../core/provider-http';

const FACEBOOK_GRAPH = 'https://graph.facebook.com/v20.0';

function qs(params: Record<string, string | number | undefined | null>): string {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') search.set(key, String(value));
  }
  return search.toString();
}

export class MetaStudioClient {
  constructor(
    private readonly accessToken: string,
    private readonly graph = FACEBOOK_GRAPH
  ) {}

  private get(path: string, params: Record<string, string | number | undefined | null> = {}) {
    return providerRequest(`${this.graph}${path}?${qs({ access_token: this.accessToken, ...params })}`, this.accessToken);
  }

  private send(path: string, method: string, body?: Record<string, unknown>) {
    const payload = new URLSearchParams();
    payload.set('access_token', this.accessToken);
    for (const [key, value] of Object.entries(body || {})) {
      if (value !== undefined && value !== null) payload.set(key, String(value));
    }
    return providerRequest(`${this.graph}${path}`, this.accessToken, {
      method,
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: payload,
    });
  }

  async listFacebookContent(pageId: string, pageToken?: string) {
    const feed = await this.get(`/${pageId}/feed`, {
      fields: 'id,message,created_time,permalink_url,full_picture,status_type,shares',
      limit: 25,
      after: pageToken,
    });
    const [photos, videos, reels] = await Promise.all([
      this.optionalItems(`/${pageId}/photos`, { fields: 'id,name,created_time,link,picture', limit: 15 }),
      this.optionalItems(`/${pageId}/videos`, { fields: 'id,description,created_time,permalink_url,picture', limit: 15 }),
      this.optionalItems(`/${pageId}/video_reels`, { fields: 'id,description,created_time,permalink_url,thumbnails', limit: 15 }),
    ]);
    const items = (feed.data || []).map((item: any) => ({
      id: item.id,
      text: item.message || '',
      createdAt: item.created_time,
      permalink: item.permalink_url,
      thumbnailUrl: item.full_picture || null,
      type: item.status_type || 'post',
      shares: item.shares?.count || 0,
    }));
    const known = (id: string) => items.some((item: any) => String(item.id) === id || String(item.id).endsWith(`_${id}`));
    for (const photo of photos) {
      if (known(photo.id)) continue;
      items.push({
        id: photo.id,
        text: photo.name || '',
        createdAt: photo.created_time,
        permalink: photo.link,
        thumbnailUrl: photo.picture || null,
        type: 'photo',
        shares: 0,
      });
    }
    for (const video of videos) {
      if (known(video.id)) continue;
      items.push({
        id: video.id,
        text: video.description || '',
        createdAt: video.created_time,
        permalink: video.permalink_url,
        thumbnailUrl: video.picture || null,
        type: 'video',
        shares: 0,
      });
    }
    for (const reel of reels) {
      if (known(reel.id)) continue;
      items.push({
        id: reel.id,
        text: reel.description || '',
        createdAt: reel.created_time,
        permalink: reel.permalink_url,
        thumbnailUrl: reel.thumbnails?.data?.[0]?.uri || null,
        type: 'reel',
        shares: 0,
      });
    }
    return { items, nextPageToken: feed.paging?.cursors?.after || null };
  }

  private async optionalItems(path: string, params: Record<string, string | number>) {
    try {
      const data = await this.get(path, params);
      return data.data || [];
    } catch {
      return [];
    }
  }

  async updateFacebookPost(postId: string, message: string) {
    return this.send(`/${postId}`, 'POST', { message });
  }

  async deleteObject(id: string) {
    return providerRequest(`${this.graph}/${id}?${qs({ access_token: this.accessToken })}`, this.accessToken, {
      method: 'DELETE',
    });
  }

  async listComments(objectId: string, instagram = false) {
    const fields = instagram
      ? 'id,text,username,timestamp,like_count,hidden'
      : 'id,message,from,created_time,like_count,is_hidden,comment_count';
    const data = await this.get(`/${objectId}/comments`, { fields, limit: 50 });
    return (data.data || []).map((item: any) => ({
      id: item.id,
      text: item.message || item.text || '',
      author: item.from?.name || item.username || 'Unknown',
      createdAt: item.created_time || item.timestamp,
      likeCount: item.like_count || 0,
      hidden: Boolean(item.is_hidden || item.hidden),
    }));
  }

  async replyToComment(commentId: string, message: string, instagram = false) {
    if (instagram) {
      return this.send(`/${commentId}/replies`, 'POST', { message });
    }
    return this.send(`/${commentId}/comments`, 'POST', { message });
  }

  async hideComment(commentId: string, hidden: boolean, instagram = false) {
    if (instagram) return this.send(`/${commentId}`, 'POST', { hide: hidden });
    return this.send(`/${commentId}`, 'POST', { is_hidden: hidden });
  }

  async pageInsights(pageId: string) {
    const metric = 'page_media_view,page_post_engagements,page_follows,page_daily_follows';
    try {
      return await this.get(`/${pageId}/insights`, { metric, period: 'day' });
    } catch {
      return this.get(`/${pageId}/insights`, { metric: 'page_impressions,page_post_engagements,page_fans', period: 'day' });
    }
  }

  async postInsights(postId: string) {
    try {
      return await this.get(`/${postId}/insights`, { metric: 'post_media_view,post_clicks,post_reactions_by_type_total' });
    } catch {
      return this.get(`/${postId}/insights`, { metric: 'post_impressions,post_engaged_users' });
    }
  }

  async listInstagramMedia(igUserId: string, pageToken?: string) {
    const data = await this.get(`/${igUserId}/media`, {
      fields: 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp,like_count,comments_count',
      limit: 25,
      after: pageToken,
    });
    return {
      items: (data.data || []).map((item: any) => ({
        id: item.id,
        text: item.caption || '',
        createdAt: item.timestamp,
        permalink: item.permalink,
        thumbnailUrl: item.thumbnail_url || item.media_url || null,
        type: item.media_type,
        likeCount: item.like_count || 0,
        commentCount: item.comments_count || 0,
      })),
      nextPageToken: data.paging?.cursors?.after || null,
    };
  }

  async updateInstagramCaption(mediaId: string, caption: string) {
    return this.send(`/${mediaId}`, 'POST', { caption });
  }

  async instagramInsights(igUserId: string) {
    return this.get(`/${igUserId}/insights`, { metric: 'reach,profile_views,accounts_engaged', period: 'day', metric_type: 'total_value' });
  }

  async instagramMediaInsights(mediaId: string) {
    try {
      return await this.get(`/${mediaId}/insights`, { metric: 'reach,likes,comments,saved,shares,total_interactions' });
    } catch {
      return this.get(`/${mediaId}/insights`, { metric: 'plays,reach,likes,comments,saved,shares' });
    }
  }
}
