import { providerRequest } from '../../core/provider-http';

const API = 'https://graph.threads.net/v1.0';

export class ThreadsStudioClient {
  constructor(private readonly accessToken: string) {}

  private get(path: string) {
    const joiner = path.includes('?') ? '&' : '?';
    return providerRequest(`${API}${path}${joiner}access_token=${encodeURIComponent(this.accessToken)}`, this.accessToken);
  }

  async listPosts(userId: string, pageToken?: string) {
    const after = pageToken ? `&after=${encodeURIComponent(pageToken)}` : '';
    const data = await this.get(
      `/${userId}/threads?fields=id,text,media_type,media_url,permalink,timestamp,username&limit=25${after}`
    );
    return {
      items: (data.data || []).map((item: any) => ({
        id: item.id,
        text: item.text || '',
        createdAt: item.timestamp,
        permalink: item.permalink,
        thumbnailUrl: item.media_url || null,
        type: item.media_type,
      })),
      nextPageToken: data.paging?.cursors?.after || null,
    };
  }

  async deletePost(postId: string) {
    await providerRequest(`${API}/${postId}?access_token=${encodeURIComponent(this.accessToken)}`, this.accessToken, {
      method: 'DELETE',
    });
  }

  async listReplies(postId: string) {
    const data = await this.get(`/${postId}/replies?fields=id,text,username,timestamp`);
    return (data.data || []).map((item: any) => ({
      id: item.id,
      text: item.text || '',
      author: item.username || 'Threads user',
      createdAt: item.timestamp,
    }));
  }

  async reply(userId: string, postId: string, text: string) {
    const created = await providerRequest(`${API}/${userId}/threads`, this.accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        media_type: 'TEXT',
        text,
        reply_to_id: postId,
        access_token: this.accessToken,
      }),
    });
    return providerRequest(`${API}/${userId}/threads_publish`, this.accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ creation_id: created.id, access_token: this.accessToken }),
    });
  }

  async userInsights(userId: string) {
    return this.get(`/${userId}/threads_insights?metric=views,likes,replies,reposts,quotes`);
  }

  async postInsights(postId: string) {
    return this.get(`/${postId}/insights?metric=views,likes,replies,reposts,quotes`);
  }
}
