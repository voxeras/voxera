import { ListeningService } from '../src/modules/listening/listening.service';
import { ListeningQueryModel } from '../src/database/models/listening-query.model';
import { ListeningMatchModel } from '../src/database/models/listening-match.model';

describe('Phase 7 Social Listening Service', () => {
  let service: ListeningService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new ListeningService();
  });

  it('should list listening query streams', async () => {
    jest.spyOn(ListeningQueryModel, 'find').mockReturnValue({
      sort: jest.fn().mockResolvedValue([
        {
          _id: 'q-1',
          name: 'Brand Monitor',
          description: 'Tracks brand mentions',
          keywords: ['voxera'],
          excludedKeywords: [],
          matchTypes: ['keyword'],
          languages: ['en'],
          providers: ['x'],
          enabled: true,
          createdAt: new Date(),
        },
      ]),
    } as any);

    jest.spyOn(ListeningMatchModel, 'aggregate').mockResolvedValue([
      { _id: 'q-1', total: 5, positive: 3, negative: 1 },
    ] as any);

    const streams = await service.listStreams('org-1', 'ws-1');
    expect(streams.length).toBe(1);
    expect(streams[0].name).toBe('Brand Monitor');
  });

  it('should return real-time listening feed items', async () => {
    jest.spyOn(ListeningMatchModel, 'find').mockReturnValue({
      sort: jest.fn().mockReturnValue({
        limit: jest.fn().mockResolvedValue([
          {
            _id: 'm-1',
            queryId: 'q-1',
            provider: 'x',
            providerPostId: 'p-1',
            author: { name: 'Tech Fan', handle: '@fan' },
            content: 'Voxera is great!',
            sentiment: 'positive',
            sentimentScore: 0.9,
            matchedKeywords: ['voxera'],
            engagement: { likes: 10 },
            publishedAt: new Date(),
          },
        ]),
      }),
    } as any);

    const feed = await service.getFeed('org-1', 'ws-1');
    expect(feed.length).toBe(1);
    expect(feed[0].sentiment).toBe('positive');
  });
});
