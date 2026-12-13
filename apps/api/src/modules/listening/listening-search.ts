import { meteredXRead } from '../../common/vendors';
import { ForbiddenError } from '../../common/errors';
import { SocialProviderAccountModel } from '@voxera/db/models/social-provider-account.model';
import { loadDecryptedCredentials } from '../social/social-credentials.helper';
import { queryDataPartner } from '../../common/services/data-partner.service';
import { searchWebMentions, type WebKind } from './sources';
import type { SocialProviderType } from '@voxera/types';

export interface PublicSearchHit {
  provider: string;
  sourceId: string;
  text: string;
  authorName: string;
  authorHandle: string;
  followersCount: number;
  url?: string | null;
  publishedAt: Date;
  likes?: number;
  shares?: number;
  replies?: number;
  /** Paid vendor that returned it (for "not relevant" feedback). */
  vendorId?: string | null;
}

async function firstAccount(organizationId: string, providers: string[]) {
  const account = await SocialProviderAccountModel.findOne({
    organizationId,
    provider: { $in: providers as SocialProviderType[] },
    status: 'active',
    deletedAt: null,
  });
  if (!account) return null;
  const credentials = await loadDecryptedCredentials(account._id.toString(), organizationId);
  return { account, credentials };
}

async function readJson(response: Response) {
  const text = await response.text();
  try {
    return text ? JSON.parse(text) : {};
  } catch {
    return {};
  }
}

export async function searchOfficialAndPartner(input: {
  organizationId: string;
  keywords: string[];
  providers: string[];
  /** Only web mentions newer than this (the stream's last run). */
  since?: Date | null;
  languages?: string[];
}): Promise<{ hits: PublicSearchHit[]; notes: string[] }> {
  const query = input.keywords.filter(Boolean).slice(0, 5).join(' ').trim();
  const hits: PublicSearchHit[] = [];
  const notes: string[] = [];
  if (!query) return { hits, notes };

  const wanted = input.providers.map((item) => item.toLowerCase());
  const wants = (name: string) => wanted.includes(name);

  if (wants('youtube')) {
    const youtube = await searchYouTube(input.organizationId, query);
    hits.push(...youtube.hits);
    if (youtube.note) notes.push(youtube.note);
  }
  if (wants('reddit')) {
    const reddit = await searchReddit(query);
    hits.push(...reddit.hits);
    if (reddit.note) notes.push(reddit.note);
  }
  if (wants('bluesky')) {
    const bluesky = await searchBluesky(query);
    hits.push(...bluesky.hits);
    if (bluesky.note) notes.push(bluesky.note);
  }
  if (wants('mastodon')) {
    const mastodon = await searchMastodon(input.organizationId, query);
    hits.push(...mastodon.hits);
    if (mastodon.note) notes.push(mastodon.note);
  }
  if (wants('x') || wants('twitter')) {
    const x = await searchX(input.organizationId, query);
    hits.push(...x.hits);
    if (x.note) notes.push(x.note);
  }

  const metaWanted = wants('facebook') || wants('instagram') || wants('meta');
  if (metaWanted) {
    const meta = await searchMetaMentions(input.organizationId, query);
    hits.push(...meta.hits);
    if (meta.note) notes.push(meta.note);
  }
  if (wants('tiktok')) {
    const tiktok = await searchTikTokMentions(input.organizationId, query);
    hits.push(...tiktok.hits);
    if (tiktok.note) notes.push(tiktok.note);
  }
  // News, blogs, forums and review sites: one call to the active listening vendor (Webz.io,
  // NewsAPI.ai or the generic partner, in the order set in the admin console).
  const webKinds = (['news', 'blogs', 'forums', 'reviews'] as WebKind[]).filter((k) => wants(k) || (k === 'news' && wants('web')));
  if (webKinds.length) {
    const web = await searchWebMentions({
      organizationId: input.organizationId,
      query,
      kinds: webKinds,
      since: input.since || new Date(Date.now() - 24 * 3_600_000),
      languages: input.languages,
    });
    hits.push(
      ...web.mentions.map((m) => ({
        provider: m.kind,
        sourceId: m.id,
        text: m.text,
        authorName: m.author || m.site || m.kind,
        authorHandle: m.site || m.kind,
        followersCount: 0,
        url: m.url || null,
        publishedAt: m.publishedAt,
        vendorId: web.vendorId,
      }))
    );
    notes.push(...web.notes);
  }
  // #hashtags: Instagram's hashtag search (needs an Instagram professional account and Meta approval).
  const hashtags = input.keywords.filter((k) => /^#[\p{L}\p{N}_]{2,}$/u.test(k.trim()));
  if (hashtags.length && (wants('instagram') || wants('meta'))) {
    const ig = await searchInstagramHashtags(input.organizationId, hashtags);
    hits.push(...ig.hits);
    if (ig.note) notes.push(ig.note);
  }
  if (wants('pinterest')) {
    const comments = await queryDataPartner({ kind: 'pinterest_comments', query, providers: ['pinterest'], organizationId: input.organizationId });
    hits.push(...partnerHits(comments.rows, 'pinterest'));
    if (comments.note) notes.push(comments.note);
  }

  return { hits, notes };
}

function partnerHits(rows: Array<Record<string, any>>, fallbackProvider: string): PublicSearchHit[] {
  return rows.map((row, index) => ({
    provider: String(row.provider || fallbackProvider),
    sourceId: String(row.id || `${fallbackProvider}:${index}:${row.url || row.text || ''}`).slice(0, 180),
    text: String(row.text || '').slice(0, 2000),
    authorName: String(row.author || row.handle || 'Someone'),
    authorHandle: String(row.handle || row.author || fallbackProvider),
    followersCount: Number(row.followersCount || 0),
    url: row.url ? String(row.url) : null,
    publishedAt: row.publishedAt ? new Date(row.publishedAt) : new Date(),
    likes: Number(row.metrics?.likes || 0),
    shares: Number(row.metrics?.shares || 0),
    replies: Number(row.metrics?.replies || 0),
    vendorId: 'data_partner',
  })).filter((hit) => hit.text);
}

async function searchYouTube(organizationId: string, query: string) {
  const connected = await firstAccount(organizationId, ['youtube']);
  if (!connected?.credentials?.accessToken) {
    return { hits: [] as PublicSearchHit[], note: 'Connect a YouTube account to search public videos.' };
  }
  try {
    const response = await fetch(
      `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=10&q=${encodeURIComponent(query)}`,
      { headers: { Authorization: `Bearer ${connected.credentials.accessToken}` } }
    );
    const body = await readJson(response);
    if (!response.ok) {
      return { hits: [] as PublicSearchHit[], note: body.error?.message || 'YouTube did not return search results.' };
    }
    const items = Array.isArray(body.items) ? body.items : [];
    return {
      hits: items.map((item: any) => ({
        provider: 'youtube',
        sourceId: String(item.id?.videoId || item.etag || ''),
        text: String(item.snippet?.title || item.snippet?.description || ''),
        authorName: String(item.snippet?.channelTitle || 'YouTube'),
        authorHandle: String(item.snippet?.channelTitle || 'youtube'),
        followersCount: 0,
        url: item.id?.videoId ? `https://www.youtube.com/watch?v=${item.id.videoId}` : null,
        publishedAt: item.snippet?.publishedAt ? new Date(item.snippet.publishedAt) : new Date(),
      })).filter((hit: PublicSearchHit) => hit.sourceId && hit.text),
      note: items.length === 0 ? 'YouTube returned no videos for this query.' : null,
    };
  } catch {
    return { hits: [] as PublicSearchHit[], note: 'YouTube did not return search results.' };
  }
}

async function searchReddit(query: string) {
  try {
    const response = await fetch(
      `https://www.reddit.com/search.json?q=${encodeURIComponent(query)}&limit=10&sort=new`,
      { headers: { 'User-Agent': 'voxera-listening/1.0' } }
    );
    const body = await readJson(response);
    if (!response.ok) {
      return { hits: [] as PublicSearchHit[], note: 'Reddit did not return search results.' };
    }
    const children = Array.isArray(body.data?.children) ? body.data.children : [];
    return {
      hits: children.map((child: any) => ({
        provider: 'reddit',
        sourceId: String(child.data?.id || child.data?.name || ''),
        text: String(child.data?.title || child.data?.selftext || ''),
        authorName: String(child.data?.author || 'reddit'),
        authorHandle: String(child.data?.author || 'reddit'),
        followersCount: 0,
        url: child.data?.permalink ? `https://www.reddit.com${child.data.permalink}` : null,
        publishedAt: child.data?.created_utc ? new Date(child.data.created_utc * 1000) : new Date(),
        likes: Number(child.data?.score || 0),
        replies: Number(child.data?.num_comments || 0),
      })).filter((hit: PublicSearchHit) => hit.sourceId && hit.text),
      note: children.length === 0 ? 'Reddit returned no posts for this query.' : null,
    };
  } catch {
    return { hits: [] as PublicSearchHit[], note: 'Reddit did not return search results.' };
  }
}

async function searchBluesky(query: string) {
  try {
    const response = await fetch(
      `https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(query)}&limit=10`
    );
    const body = await readJson(response);
    if (!response.ok) {
      return { hits: [] as PublicSearchHit[], note: 'Bluesky did not return search results.' };
    }
    const posts = Array.isArray(body.posts) ? body.posts : [];
    return {
      hits: posts.map((post: any) => ({
        provider: 'bluesky',
        sourceId: String(post.uri || post.cid || ''),
        text: String(post.record?.text || ''),
        authorName: String(post.author?.displayName || post.author?.handle || 'Bluesky'),
        authorHandle: String(post.author?.handle || 'bluesky'),
        followersCount: Number(post.author?.followersCount || 0),
        url: post.uri ? `https://bsky.app/profile/${post.author?.handle || ''}/post/${String(post.uri).split('/').pop()}` : null,
        publishedAt: post.record?.createdAt ? new Date(post.record.createdAt) : new Date(),
        likes: Number(post.likeCount || 0),
        shares: Number(post.repostCount || 0),
        replies: Number(post.replyCount || 0),
      })).filter((hit: PublicSearchHit) => hit.sourceId && hit.text),
      note: posts.length === 0 ? 'Bluesky returned no posts for this query.' : null,
    };
  } catch {
    return { hits: [] as PublicSearchHit[], note: 'Bluesky did not return search results.' };
  }
}

async function searchMastodon(organizationId: string, query: string) {
  const connected = await firstAccount(organizationId, ['mastodon']);
  const host = String((connected?.account.metadata as { instanceUrl?: string } | undefined)?.instanceUrl || 'https://mastodon.social').replace(/\/+$/, '');
  const headers: Record<string, string> = {};
  if (connected?.credentials?.accessToken) {
    headers.Authorization = `Bearer ${connected.credentials.accessToken}`;
  }
  try {
    const response = await fetch(`${host}/api/v2/search?q=${encodeURIComponent(query)}&type=statuses&limit=10`, { headers });
    const body = await readJson(response);
    if (!response.ok) {
      return { hits: [] as PublicSearchHit[], note: 'Mastodon did not return search results.' };
    }
    const statuses = Array.isArray(body.statuses) ? body.statuses : [];
    return {
      hits: statuses.map((status: any) => ({
        provider: 'mastodon',
        sourceId: String(status.id || ''),
        text: String(status.content || '').replace(/<[^>]+>/g, ' ').trim(),
        authorName: String(status.account?.display_name || status.account?.username || 'Mastodon'),
        authorHandle: String(status.account?.acct || status.account?.username || 'mastodon'),
        followersCount: Number(status.account?.followers_count || 0),
        url: status.url || status.uri || null,
        publishedAt: status.created_at ? new Date(status.created_at) : new Date(),
        likes: Number(status.favourites_count || 0),
        shares: Number(status.reblogs_count || 0),
        replies: Number(status.replies_count || 0),
      })).filter((hit: PublicSearchHit) => hit.sourceId && hit.text),
      note: statuses.length === 0 ? 'Mastodon returned no posts for this query.' : null,
    };
  } catch {
    return { hits: [] as PublicSearchHit[], note: 'Mastodon did not return search results.' };
  }
}

async function searchX(organizationId: string, query: string) {
  const connected = await firstAccount(organizationId, ['x', 'twitter']);
  const scopes = connected?.credentials?.scopes || [];
  const scoped = scopes.some((scope) => /tweet\.read|search/i.test(scope));
  if (!connected?.credentials?.accessToken || !scoped) {
    const partner = await queryDataPartner({ kind: 'listening', query, providers: ['x'], organizationId });
    return {
      hits: partnerHits(partner.rows, 'x'),
      note: partner.note || (!connected?.credentials?.accessToken
        ? 'Connect an X account with search scope, or set a data partner, to search public posts.'
        : 'This X token is not scoped for search.'),
    };
  }
  try {
    // X reads are paid per post: they count against the plan's monthly X read allowance.
    const accessToken = connected.credentials.accessToken;
    let response: Response;
    let body: any;
    try {
      ({ response, body } = await meteredXRead(
        organizationId,
        async () => {
          const res = await fetch(
            `https://api.twitter.com/2/tweets/search/recent?query=${encodeURIComponent(query)}&max_results=10&tweet.fields=created_at,public_metrics&expansions=author_id&user.fields=name,username,public_metrics`,
            { headers: { Authorization: `Bearer ${accessToken}` } }
          );
          return { response: res, body: await readJson(res) };
        },
        (r) => (r.response.ok && Array.isArray(r.body?.data) ? r.body.data.length : 0)
      ));
    } catch (err) {
      if (err instanceof ForbiddenError) {
        const partner = await queryDataPartner({ kind: 'listening', query, providers: ['x'], organizationId });
        return { hits: partnerHits(partner.rows, 'x'), note: partner.note || err.message };
      }
      throw err;
    }
    if (!response.ok) {
      const partner = await queryDataPartner({ kind: 'listening', query, providers: ['x'], organizationId });
      return {
        hits: partnerHits(partner.rows, 'x'),
        note: partner.note || body.detail || body.title || 'X did not return search results.',
      };
    }
    const users = new Map(
      (Array.isArray(body.includes?.users) ? body.includes.users : []).map((user: any) => [String(user.id), user])
    );
    const tweets = Array.isArray(body.data) ? body.data : [];
    return {
      hits: tweets.map((tweet: any) => {
        const user = (users.get(String(tweet.author_id)) || {}) as {
          name?: string;
          username?: string;
          public_metrics?: { followers_count?: number };
        };
        return {
          provider: 'x',
          sourceId: String(tweet.id || ''),
          text: String(tweet.text || ''),
          authorName: String(user.name || 'X'),
          authorHandle: String(user.username || 'x'),
          followersCount: Number(user.public_metrics?.followers_count || 0),
          url: tweet.id ? `https://x.com/i/web/status/${tweet.id}` : null,
          publishedAt: tweet.created_at ? new Date(tweet.created_at) : new Date(),
          likes: Number(tweet.public_metrics?.like_count || 0),
          shares: Number(tweet.public_metrics?.retweet_count || 0),
          replies: Number(tweet.public_metrics?.reply_count || 0),
        };
      }).filter((hit: PublicSearchHit) => hit.sourceId && hit.text),
      note: tweets.length === 0 ? 'X returned no posts for this query.' : null,
    };
  } catch {
    return { hits: [] as PublicSearchHit[], note: 'X did not return search results.' };
  }
}

/**
 * Recent public posts for each #hashtag via the Instagram Graph API. Instagram allows 30
 * unique hashtags per account per 7 days, so we search at most 5 per run.
 */
export async function searchInstagramHashtags(organizationId: string, hashtags: string[], fetchImpl: typeof fetch = fetch) {
  const connected = await firstAccount(organizationId, ['instagram']);
  if (!connected?.credentials?.accessToken) {
    return { hits: [] as PublicSearchHit[], note: 'Connect an Instagram professional account to search hashtags.' };
  }
  const igId = connected.account.providerAccountId;
  const token = connected.credentials.accessToken;
  const hits: PublicSearchHit[] = [];
  const failures: string[] = [];
  for (const tag of [...new Set(hashtags.map((h) => h.replace(/^#/, '').toLowerCase()))].slice(0, 5)) {
    try {
      const find = await fetchImpl(`https://graph.facebook.com/v21.0/ig_hashtag_search?user_id=${encodeURIComponent(igId)}&q=${encodeURIComponent(tag)}`, { headers: { Authorization: `Bearer ${token}` } });
      const found = await readJson(find);
      const hashtagId = found?.data?.[0]?.id;
      if (!find.ok || !hashtagId) {
        failures.push(`#${tag}`);
        continue;
      }
      const media = await fetchImpl(
        `https://graph.facebook.com/v21.0/${hashtagId}/recent_media?user_id=${encodeURIComponent(igId)}&fields=id,caption,permalink,timestamp,like_count,comments_count&limit=50`,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      const body = await readJson(media);
      if (!media.ok) {
        failures.push(`#${tag}`);
        continue;
      }
      for (const item of Array.isArray(body.data) ? body.data : []) {
        if (!item.caption) continue;
        hits.push({
          provider: 'instagram',
          sourceId: `ig_hashtag:${item.id}`,
          text: String(item.caption).slice(0, 2000),
          // Hashtag search doesn't return the author; the permalink opens the post.
          authorName: 'Instagram user',
          authorHandle: `#${tag}`,
          followersCount: 0,
          url: item.permalink || null,
          publishedAt: item.timestamp ? new Date(item.timestamp) : new Date(),
          likes: Number(item.like_count || 0),
          replies: Number(item.comments_count || 0),
        });
      }
    } catch {
      failures.push(`#${tag}`);
    }
  }
  return { hits, note: failures.length ? `Instagram didn’t return results for ${failures.join(', ')}. Hashtag search needs Meta app approval (instagram_basic).` : null };
}

async function searchMetaMentions(organizationId: string, query: string) {
  const connected = await firstAccount(organizationId, ['facebook', 'instagram', 'meta']);
  if (!connected?.credentials?.accessToken) {
    const partner = await queryDataPartner({ kind: 'listening', query, providers: ['facebook', 'instagram'], organizationId });
    return {
      hits: partnerHits(partner.rows, 'facebook'),
      note: partner.note || 'Connect a Facebook Page or Instagram account to look up mentions, or set a data partner.',
    };
  }
  const hits: PublicSearchHit[] = [];
  const accountId = connected.account.providerAccountId;
  const token = connected.credentials.accessToken;
  const paths =
    connected.account.provider === 'instagram'
      ? [`/${accountId}/mentioned_media?fields=id,caption,timestamp,permalink,username`]
      : [`/${accountId}/tagged?fields=id,message,created_time,permalink_url,from`];
  for (const path of paths) {
    try {
      const response = await fetch(`https://graph.facebook.com/v21.0${path}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const body = await readJson(response);
      if (!response.ok) continue;
      for (const item of Array.isArray(body.data) ? body.data : []) {
        const text = String(item.caption || item.message || '');
        if (!text.toLowerCase().includes(query.toLowerCase().split(' ')[0] || '')) continue;
        hits.push({
          provider: connected.account.provider,
          sourceId: String(item.id || ''),
          text,
          authorName: String(item.from?.name || item.username || connected.account.displayName),
          authorHandle: String(item.from?.id || item.username || connected.account.username),
          followersCount: 0,
          url: item.permalink || item.permalink_url || null,
          publishedAt: item.timestamp || item.created_time ? new Date(item.timestamp || item.created_time) : new Date(),
        });
      }
    } catch {
      // Official mention endpoints are optional on a normal token.
    }
  }
  if (hits.length > 0) return { hits, note: null };
  const partner = await queryDataPartner({ kind: 'listening', query, providers: ['facebook', 'instagram'], organizationId });
  return {
    hits: partnerHits(partner.rows, connected.account.provider),
    note: partner.note || 'This Meta token did not return public mentions.',
  };
}

async function searchTikTokMentions(organizationId: string, query: string) {
  const connected = await firstAccount(organizationId, ['tiktok']);
  if (connected?.credentials?.accessToken) {
    try {
      const response = await fetch('https://open.tiktokapis.com/v2/research/video/query/', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${connected.credentials.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ query: { and: [{ operation: 'EQ', field_name: 'keyword', field_values: [query] }] }, max_count: 10 }),
      });
      const body = await readJson(response);
      const videos = Array.isArray(body.data?.videos) ? body.data.videos : [];
      if (response.ok && videos.length) {
        return {
          hits: videos.map((video: any) => ({
            provider: 'tiktok',
            sourceId: String(video.id || video.video_id || ''),
            text: String(video.video_description || video.title || ''),
            authorName: String(video.username || 'TikTok'),
            authorHandle: String(video.username || 'tiktok'),
            followersCount: 0,
            url: video.id ? `https://www.tiktok.com/@${video.username || 'video'}/video/${video.id}` : null,
            publishedAt: video.create_time ? new Date(Number(video.create_time) * 1000) : new Date(),
          })).filter((hit: PublicSearchHit) => hit.sourceId && hit.text),
          note: null,
        };
      }
    } catch {
      // Research endpoints are not on a normal creator token.
    }
  }
  const partner = await queryDataPartner({ kind: 'listening', query, providers: ['tiktok'], organizationId });
  return {
    hits: partnerHits(partner.rows, 'tiktok'),
    note: partner.note || 'TikTok public mentions need a research-scoped token or a data partner.',
  };
}
