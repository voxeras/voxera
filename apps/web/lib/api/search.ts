import { apiClient } from './client';

export interface SearchResultItem {
  id: string;
  category: 'content' | 'media' | 'social_account' | 'publication' | 'member' | 'conversation';
  title: string;
  subtitle?: string;
  preview?: string;
  deepLink: string;
  metadata?: Record<string, unknown>;
}

export const searchApi = {
  async query(params: { q: string; category?: string }): Promise<SearchResultItem[]> {
    if (!params.q.trim()) return [];

    try {
      return await apiClient.get<SearchResultItem[]>('/api/v1/search', { params });
    } catch {
      const q = params.q.toLowerCase();
      const mockPool: SearchResultItem[] = [
        { id: '1', category: 'content', title: 'Summer Campaign Reel #2', subtitle: 'Reel • Ready for review', preview: 'Discover our top 5 productivity secrets with Voxera...', deepLink: '/app/content' },
        { id: '2', category: 'publication', title: 'Q3 Product Announcement Post', subtitle: 'LinkedIn & X • Scheduled for Sep 15', deepLink: '/app/publishing' },
        { id: '3', category: 'media', title: 'voxera_banner_highres.png', subtitle: 'Image PNG • 2.4 MB', deepLink: '/app/media' },
        { id: '4', category: 'social_account', title: 'Instagram Business (@voxera)', subtitle: 'Active connection • 64.2k followers', deepLink: '/app/social' },
        { id: '5', category: 'member', title: 'Alex Johnson (alex@voxera.com)', subtitle: 'Organization Admin • Workspace Manager', deepLink: '/app/team' },
        { id: '6', category: 'conversation', title: 'Sarah Connor (@sarah_c)', subtitle: 'Instagram Direct Message • Priority: Urgent', deepLink: '/app/inbox' },
      ];

      return mockPool.filter((item) => {
        const matchesCategory = !params.category || params.category === 'all' || item.category === params.category;
        const matchesQuery = item.title.toLowerCase().includes(q) || (item.subtitle && item.subtitle.toLowerCase().includes(q)) || (item.preview && item.preview.toLowerCase().includes(q));
        return matchesCategory && matchesQuery;
      });
    }
  },
};
