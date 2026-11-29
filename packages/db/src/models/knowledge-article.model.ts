import mongoose, { Schema, Document } from 'mongoose';

/** An answer the AI may use when replying to customers. Only enabled articles are used. */
export interface IKnowledgeArticleDocument extends Document {
  organizationId: string;
  workspaceId: string;
  title: string;
  body: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const KnowledgeArticleSchema = new Schema<IKnowledgeArticleDocument>(
  {
    organizationId: { type: String, required: true, index: true },
    workspaceId: { type: String, required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 160 },
    body: { type: String, required: true, maxlength: 8000 },
    enabled: { type: Boolean, default: true },
  },
  { timestamps: true, collection: 'knowledge_articles' }
);

export const KnowledgeArticleModel = mongoose.model<IKnowledgeArticleDocument>('KnowledgeArticle', KnowledgeArticleSchema);
