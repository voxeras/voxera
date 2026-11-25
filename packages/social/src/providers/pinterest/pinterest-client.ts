import { providerRequest } from '../../core/provider-http';

const API = 'https://api.pinterest.com/v5';

export class PinterestStudioClient {
  constructor(private readonly accessToken: string) {}

  private get(path: string) {
    return providerRequest(`${API}${path}`, this.accessToken);
  }

  private send(path: string, method: string, body?: unknown) {
    return providerRequest(`${API}${path}`, this.accessToken, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    });
  }

  async listPins(bookmark?: string) {
    const query = bookmark ? `?bookmark=${encodeURIComponent(bookmark)}&page_size=25` : '?page_size=25';
    const data = await this.get(`/pins${query}`);
    return {
      items: (data.items || []).map(mapPin),
      nextPageToken: data.bookmark || null,
    };
  }

  async updatePin(pinId: string, body: { title?: string; description?: string; link?: string; boardId?: string }) {
    const data = await this.send(`/pins/${pinId}`, 'PATCH', {
      title: body.title,
      description: body.description,
      link: body.link,
      board_id: body.boardId,
    });
    return mapPin(data);
  }

  async deletePin(pinId: string) {
    await this.send(`/pins/${pinId}`, 'DELETE');
  }

  async listBoards(bookmark?: string) {
    const query = bookmark ? `?bookmark=${encodeURIComponent(bookmark)}&page_size=25` : '?page_size=25';
    const data = await this.get(`/boards${query}`);
    return {
      boards: (data.items || []).map(mapBoard),
      nextPageToken: data.bookmark || null,
    };
  }

  async createBoard(body: { name: string; description?: string; privacy?: string }) {
    const data = await this.send('/boards', 'POST', body);
    return mapBoard(data);
  }

  async updateBoard(boardId: string, body: { name?: string; description?: string; privacy?: string }) {
    const data = await this.send(`/boards/${boardId}`, 'PATCH', body);
    return mapBoard(data);
  }

  async deleteBoard(boardId: string) {
    await this.send(`/boards/${boardId}`, 'DELETE');
  }

  async analytics(startDate: string, endDate: string) {
    return this.get(
      `/user_account/analytics?start_date=${startDate}&end_date=${endDate}&metric_types=IMPRESSION,PIN_CLICK,OUTBOUND_CLICK,SAVE`
    );
  }

  async pinAnalytics(pinId: string, startDate: string, endDate: string) {
    return this.get(
      `/pins/${pinId}/analytics?start_date=${startDate}&end_date=${endDate}&metric_types=IMPRESSION,PIN_CLICK,OUTBOUND_CLICK,SAVE`
    );
  }
}

function mapPin(item: any) {
  return {
    id: item.id,
    title: item.title || '',
    description: item.description || '',
    link: item.link || '',
    boardId: item.board_id || '',
    createdAt: item.created_at,
    thumbnailUrl: item.media?.images?.['150x150']?.url || item.media?.images?.['400x300']?.url || null,
  };
}

function mapBoard(item: any) {
  return {
    id: item.id,
    name: item.name || '',
    description: item.description || '',
    privacy: item.privacy || 'PUBLIC',
    pinCount: item.pin_count || 0,
  };
}
