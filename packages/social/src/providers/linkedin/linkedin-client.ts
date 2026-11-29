import { providerRequest } from '../../core/provider-http';

const REST = 'https://api.linkedin.com/rest';

function headers(): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'LinkedIn-Version': '202405',
    'X-Restli-Protocol-Version': '2.0.0',
  };
}

export class LinkedInStudioClient {
  constructor(private readonly accessToken: string) {}

  async listPosts(authorUrn: string) {
    const data = await providerRequest(
      `${REST}/posts?q=author&author=${encodeURIComponent(authorUrn)}&count=20&sortBy=LAST_MODIFIED`,
      this.accessToken,
      { headers: headers() }
    );
    const elements = data.elements || [];
    return elements.map((item: any) => ({
      id: item.id,
      text: item.commentary || '',
      createdAt: item.publishedAt || item.createdAt,
      permalink: item.id ? `https://www.linkedin.com/feed/update/${encodeURIComponent(item.id)}` : null,
      type: item.content?.media ? 'media' : 'post',
    }));
  }

  async deletePost(postUrn: string) {
    await providerRequest(`${REST}/posts/${encodeURIComponent(postUrn)}`, this.accessToken, {
      method: 'DELETE',
      headers: headers(),
    });
  }

  async listComments(postUrn: string) {
    const data = await providerRequest(
      `${REST}/socialActions/${encodeURIComponent(postUrn)}/comments`,
      this.accessToken,
      { headers: headers() }
    );
    return (data.elements || []).map((item: any) => ({
      id: item.commentUrn || item.id,
      text: item.message?.text || '',
      author: item.actor || 'LinkedIn member',
      createdAt: item.created?.time ? new Date(item.created.time).toISOString() : null,
    }));
  }

  async postActions(postUrn: string) {
    return providerRequest(`${REST}/socialActions/${encodeURIComponent(postUrn)}`, this.accessToken, {
      headers: headers(),
    });
  }

  async reply(postUrn: string, actorUrn: string, text: string) {
    return providerRequest(`${REST}/socialActions/${encodeURIComponent(postUrn)}/comments`, this.accessToken, {
      method: 'POST',
      headers: headers(),
      body: JSON.stringify({ actor: actorUrn, message: { text } }),
    });
  }

  async shareStatistics(organizationUrn: string) {
    return providerRequest(
      `${REST}/organizationalEntityShareStatistics?q=organizationalEntity&organizationalEntity=${encodeURIComponent(organizationUrn)}`,
      this.accessToken,
      { headers: headers() }
    );
  }
}
