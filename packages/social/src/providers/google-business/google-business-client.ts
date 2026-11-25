import { providerRequest } from '../../core/provider-http';

const INFO = 'https://mybusinessbusinessinformation.googleapis.com/v1';
const ACCOUNTS = 'https://mybusinessaccountmanagement.googleapis.com/v1';
const V4 = 'https://mybusiness.googleapis.com/v4';
const PERFORMANCE = 'https://businessprofileperformance.googleapis.com/v1';

export class GoogleBusinessClient {
  constructor(private readonly accessToken: string) {}

  accounts() {
    return providerRequest(`${ACCOUNTS}/accounts`, this.accessToken);
  }

  locations(accountName: string) {
    return providerRequest(
      `${INFO}/${accountName}/locations?readMask=name,title,storefrontAddress,metadata,websiteUri`,
      this.accessToken
    );
  }

  posts(parent: string) {
    return providerRequest(`${V4}/${parent}/localPosts`, this.accessToken);
  }

  createPost(parent: string, body: Record<string, unknown>) {
    return providerRequest(`${V4}/${parent}/localPosts`, this.accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  updatePost(name: string, body: Record<string, unknown>, updateMask: string) {
    return providerRequest(`${V4}/${name}?updateMask=${encodeURIComponent(updateMask)}`, this.accessToken, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
  }

  deletePost(name: string) {
    return providerRequest(`${V4}/${name}`, this.accessToken, { method: 'DELETE' });
  }

  reviews(parent: string) {
    return providerRequest(`${V4}/${parent}/reviews`, this.accessToken);
  }

  replyToReview(name: string, comment: string) {
    return providerRequest(`${V4}/${name}/reply`, this.accessToken, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comment }),
    });
  }

  performance(locationName: string) {
    const end = new Date();
    const start = new Date(Date.now() - 28 * 24 * 60 * 60 * 1000);
    const date = (value: Date) => ({ year: value.getUTCFullYear(), month: value.getUTCMonth() + 1, day: value.getUTCDate() });
    return providerRequest(`${PERFORMANCE}/${locationName}:fetchMultiDailyMetricsTimeSeries`, this.accessToken, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        dailyMetrics: [
          'BUSINESS_IMPRESSIONS_DESKTOP_MAPS',
          'BUSINESS_IMPRESSIONS_DESKTOP_SEARCH',
          'BUSINESS_IMPRESSIONS_MOBILE_MAPS',
          'BUSINESS_IMPRESSIONS_MOBILE_SEARCH',
          'CALL_CLICKS',
          'WEBSITE_CLICKS',
          'BUSINESS_DIRECTION_REQUESTS',
        ],
        dailyRange: { startDate: date(start), endDate: date(end) },
      }),
    });
  }
}

export function mapLocalPost(post: any) {
  return {
    id: post.name,
    text: post.summary || post.event?.title || post.offer?.title || '',
    createdAt: post.createTime,
    permalink: post.searchUrl || null,
    thumbnailUrl: post.media?.[0]?.googleUrl || null,
    type: post.topicType || 'STANDARD',
  };
}
