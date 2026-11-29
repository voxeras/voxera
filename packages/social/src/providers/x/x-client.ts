import { providerRequest } from '../../core/provider-http';

const API = 'https://api.twitter.com/2';

export class XStudioClient {
  constructor(private readonly accessToken: string) {}

  async listPosts(userId: string, paginationToken?: string) {
    const params = new URLSearchParams({
      max_results: '20',
      'tweet.fields': 'public_metrics,created_at,text',
    });
    if (paginationToken) params.set('pagination_token', paginationToken);
    const data = await providerRequest(`${API}/users/${userId}/tweets?${params.toString()}`, this.accessToken);
    return {
      items: (data.data || []).map((item: any) => ({
        id: item.id,
        text: item.text || '',
        createdAt: item.created_at,
        permalink: `https://x.com/i/status/${item.id}`,
        metrics: item.public_metrics || {},
      })),
      nextPageToken: data.meta?.next_token || null,
    };
  }

  async deletePost(tweetId: string) {
    await providerRequest(`${API}/tweets/${tweetId}`, this.accessToken, { method: 'DELETE' });
  }
}
