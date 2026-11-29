import mongoose, { Schema, Document } from 'mongoose';

/**
 * Creator profiles and audience reports from a data vendor, shared across organizations so the
 * same creator isn't paid for twice. Mongo deletes each one 30 days after it was fetched, which is
 * also how long the vendor contract lets us keep it.
 */
export interface ICreatorProfileCacheDocument extends Document {
  provider: string;
  network: string;
  externalId: string;
  profile: Record<string, unknown>;
  fetchedAt: Date;
}

const CreatorProfileCacheSchema = new Schema<ICreatorProfileCacheDocument>(
  {
    provider: { type: String, required: true },
    network: { type: String, required: true },
    externalId: { type: String, required: true },
    profile: { type: Schema.Types.Mixed, required: true },
    fetchedAt: { type: Date, required: true },
  },
  { collection: 'creator_profile_cache' }
);

CreatorProfileCacheSchema.index({ provider: 1, network: 1, externalId: 1 }, { unique: true });
CreatorProfileCacheSchema.index({ fetchedAt: 1 }, { expireAfterSeconds: 30 * 86_400 });

export const CreatorProfileCacheModel = mongoose.model<ICreatorProfileCacheDocument>('CreatorProfileCache', CreatorProfileCacheSchema);
