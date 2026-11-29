import mongoose, { Schema, Document } from 'mongoose';

/**
 * A customer review of a business location or Page (Google Business Profile reviews,
 * Facebook recommendations), synced so teams can filter, reply and report on them.
 */
export interface IReviewDocument extends Document {
  organizationId: string;
  /** The social account, or the ReviewSource id for Trustpilot and Yelp. */
  socialProviderAccountId: string;
  provider: 'google_business' | 'facebook' | 'trustpilot' | 'yelp';
  providerReviewId: string;
  /** 1–5 stars (Google). Null for Facebook, which uses recommendations. */
  rating: number | null;
  /** Facebook recommends / doesn't recommend. Null for Google. */
  recommendation: 'positive' | 'negative' | null;
  text: string;
  authorName: string;
  authorAvatarUrl: string | null;
  reviewedAt: Date;
  /** What we reply to: Google review resource name, or the Facebook open graph story id. */
  replyTarget: string;
  reply: { text: string; at: Date; byUserId: string | null; source: 'voxera' | 'platform' } | null;
  /** Link to the review on the site (Yelp shows excerpts only, so people read the rest there). */
  url: string | null;
  /** Set once a low-rating alert went out, so it never repeats. */
  alertedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ReviewSchema = new Schema<IReviewDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    socialProviderAccountId: { type: String, required: true, index: true },
    provider: { type: String, enum: ['google_business', 'facebook', 'trustpilot', 'yelp'], required: true },
    providerReviewId: { type: String, required: true },
    rating: { type: Number, min: 1, max: 5, default: null },
    recommendation: { type: String, enum: ['positive', 'negative', null], default: null },
    text: { type: String, default: '' },
    authorName: { type: String, default: 'Customer' },
    authorAvatarUrl: { type: String, default: null },
    reviewedAt: { type: Date, required: true },
    replyTarget: { type: String, required: true },
    reply: {
      type: new Schema(
        {
          text: { type: String, required: true },
          at: { type: Date, required: true },
          byUserId: { type: String, default: null },
          source: { type: String, enum: ['voxera', 'platform'], required: true },
        },
        { _id: false }
      ),
      default: null,
    },
    url: { type: String, default: null },
    alertedAt: { type: Date, default: null },
  },
  { timestamps: true, collection: 'reviews' }
);

ReviewSchema.index({ socialProviderAccountId: 1, providerReviewId: 1 }, { unique: true });
ReviewSchema.index({ organizationId: 1, reviewedAt: -1 });

export const ReviewModel = mongoose.model<IReviewDocument>('Review', ReviewSchema);
