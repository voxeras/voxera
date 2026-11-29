import { GoogleBusinessClient } from '@voxera/social';

/** A review as fetched from a network, before it is stored. */
export interface FetchedReview {
  providerReviewId: string;
  rating: number | null;
  recommendation: 'positive' | 'negative' | null;
  text: string;
  authorName: string;
  authorAvatarUrl: string | null;
  reviewedAt: Date;
  replyTarget: string;
  platformReply: { text: string; at: Date } | null;
}

const GOOGLE_STARS: Record<string, number> = { ONE: 1, TWO: 2, THREE: 3, FOUR: 4, FIVE: 5 };
const GRAPH = 'https://graph.facebook.com/v21.0';

export function mapGoogleReview(review: any): FetchedReview {
  return {
    providerReviewId: review.reviewId || review.name,
    rating: GOOGLE_STARS[String(review.starRating)] ?? null,
    recommendation: null,
    text: review.comment || '',
    authorName: review.reviewer?.isAnonymous ? 'Anonymous' : review.reviewer?.displayName || 'Google user',
    authorAvatarUrl: review.reviewer?.profilePhotoUrl || null,
    reviewedAt: new Date(review.createTime || review.updateTime || Date.now()),
    replyTarget: review.name,
    platformReply: review.reviewReply?.comment ? { text: review.reviewReply.comment, at: new Date(review.reviewReply.updateTime || Date.now()) } : null,
  };
}

export function mapFacebookRating(row: any): FetchedReview | null {
  const storyId = row.open_graph_story?.id;
  if (!storyId) return null;
  const replies = row.open_graph_story?.comments?.data || [];
  const pageReply = replies.find((c: any) => c.from?.id && c.from.id === row.pageId) || null;
  return {
    providerReviewId: storyId,
    rating: typeof row.rating === 'number' ? row.rating : null,
    recommendation: row.recommendation_type === 'negative' ? 'negative' : row.recommendation_type === 'positive' ? 'positive' : null,
    text: row.review_text || '',
    authorName: row.reviewer?.name || 'Facebook user',
    authorAvatarUrl: null,
    reviewedAt: new Date(row.created_time || Date.now()),
    replyTarget: storyId,
    platformReply: pageReply ? { text: pageReply.message || '', at: new Date(pageReply.created_time || Date.now()) } : null,
  };
}

export async function fetchReviews(provider: string, providerAccountId: string, accessToken: string): Promise<FetchedReview[]> {
  if (provider === 'google_business') {
    const data = await new GoogleBusinessClient(accessToken).reviews(providerAccountId);
    return (data.reviews || []).map(mapGoogleReview);
  }
  if (provider === 'facebook') {
    const fields = 'created_time,recommendation_type,rating,review_text,reviewer{name},open_graph_story{id,comments.limit(10){message,created_time,from}}';
    const res = await fetch(`${GRAPH}/${encodeURIComponent(providerAccountId)}/ratings?fields=${encodeURIComponent(fields)}&limit=100&access_token=${encodeURIComponent(accessToken)}`);
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error?.message || `Facebook ratings failed (${res.status})`);
    return (data.data || []).map((row: any) => mapFacebookRating({ ...row, pageId: providerAccountId })).filter(Boolean) as FetchedReview[];
  }
  return [];
}

export async function postReply(provider: string, replyTarget: string, accessToken: string, text: string): Promise<void> {
  if (provider === 'google_business') {
    await new GoogleBusinessClient(accessToken).replyToReview(replyTarget, text);
    return;
  }
  if (provider === 'facebook') {
    const res = await fetch(`${GRAPH}/${encodeURIComponent(replyTarget)}/comments`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ message: text, access_token: accessToken }).toString(),
    });
    const data: any = await res.json().catch(() => ({}));
    if (!res.ok || data.error) throw new Error(data.error?.message || `Facebook reply failed (${res.status})`);
    return;
  }
  throw new Error(`${provider} reviews can't be answered from Voxera`);
}
